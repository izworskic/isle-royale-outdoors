"""Repeatable actual-source five-day rehearsal, not an accepted navigation network.
Each proposed water approach remains separate from the source trail or facility point.
Never generate a connector across the unresolved gap.
"""
import json,sys,math,heapq
from pathlib import Path
from shapely import constrained_delaunay_triangles
from shapely.geometry import shape,Point,LineString,mapping
from shapely.ops import transform,nearest_points
from shapely.prepared import prep
from shapely.strtree import STRtree
from pyproj import Transformer
root=Path(sys.argv[1] if len(sys.argv)>1 else 'routing-evidence')
def read(n):return json.loads((root/n).read_text())
project=Transformer.from_crs(4326,32616,always_xy=True).transform
inverse=Transformer.from_crs(32616,4326,always_xy=True).transform
queue=read('island-review-queue.json');audit=read('pilot-geographic-audit.json');inventory=read('portage-candidates.json');pois=read('nps-national-pois.json')
margin=5;maxgap=60
waters={r['name']:transform(project,shape(read('island-review-queue/'+r['file'])['geometry'])) for r in queue['water'] if r['status']=='candidate-water'}
cores={};features=[];anchors={};ports={};mesh_cache={}
for n,g in waters.items():
 if not g.is_valid:continue
 inner=g.buffer(-margin);parts=list(inner.geoms) if inner.geom_type=='MultiPolygon' else [inner]
 cores[n]=[p for p in parts if not p.is_empty and p.geom_type=='Polygon']
def canon(n):return {'LeSage Lake':'Lake LeSage'}.get(n,n)
def add_anchor(id,water,ref,kind,source):
 p=Point(*project(*ref));choices=cores[water];i=min(range(len(choices)),key=lambda i:choices[i].distance(p));core=choices[i];interior=core.buffer(-.05)
 if interior.is_empty:raise ValueError('No core interior '+id)
 q=nearest_points(p,interior)[1];gap=p.distance(q)
 if gap>maxgap:raise ValueError(f'{id} approach gap {gap:.2f}m exceeds {maxgap}m')
 anchor={'id':id,'water':water,'component':i,'reference':ref,'point':list(inverse(q.x,q.y)),'gapMeters':round(gap,2),'kind':kind,'source':source,'review':'unresolved-access'}
 anchors[id]=anchor
 for role,point in [('reference',ref),('water-approach',anchor['point'])]:
  features.append({'type':'Feature','properties':{'kind':role,'id':id,'review':'unresolved-access'},'geometry':{'type':'Point','coordinates':point}})
 return anchor
for p in inventory['portages']:
 if p['number'] not in (11,10,9,8) or not p['candidates']:continue
 n=p['number'];c=p['candidates'][0]
 ports[n]={'number':n,'miles':p['officialMiles'],'geometry':c['geometry'],'from':add_anchor(f'p{n}-a',canon(p['from']),c['from']['point'],'carry-endpoint',c['from']['source']),'to':add_anchor(f'p{n}-b',canon(p['to']),c['to']['point'],'carry-endpoint',c['to']['source'])}
for p in audit['additionalPortages']:
 if p['number'] not in (2,3,4,5) or 'endpoints' not in p:continue
 n=p['number'];g=p['geometry']['coordinates'];a,b=p['endpoints'];w,z=p['endpointWaterMasks']
 if g[0]!=a:g=list(reversed(g))
 ports[n]={'number':n,'miles':p['officialMiles'],'geometry':g,'from':add_anchor(f'p{n}-a',w,a,'carry-endpoint',p['sourceFeatureId']),'to':add_anchor(f'p{n}-b',z,b,'carry-endpoint',p['sourceFeatureId'])}
if set(ports)!={2,3,4,5,8,9,10,11}:raise ValueError('Missing pilot carry evidence')
poi={f['properties']['OBJECTID']:f for f in pois['features']}
for id,oid,w in [('west-chickenbone',16331,'Chickenbone Lake'),('richie-canoe',16631,'Lake Richie'),('intermediate',15040,'Intermediate Lake'),('wood',14317,'Siskiwit Lake'),('chippewa-area',16059,'Chippewa Harbor')]:
 f=poi[oid];add_anchor(id,w,f['geometry']['coordinates'],'facility-reference',f'NPS national POI OBJECTID {oid}; arbitrary point, unknown accuracy')
def route(a,b):
 if a['water']!=b['water'] or a['component']!=b['component']:raise ValueError(f'Unconnected water hypotheses {a["id"]} {b["id"]}')
 name=a['water'];key=(name,a['component']);core=cores[name][key[1]];water=waters[name]
 x,y=Point(*project(*a['point'])),Point(*project(*b['point']));A=(x.x,x.y);B=(y.x,y.y);prepared=prep(core)
 def clear(s,t):return prepared.covers(LineString([s,t]))
 if x.distance(y)<.001:raise ValueError('Coincident distinct approach hypotheses')
 if clear(A,B):coords=[A,B];method='direct'
 else:
  method='constrained-mesh'
  if key not in mesh_cache:
   tris=list(constrained_delaunay_triangles(core).geoms)
   if not tris or len(tris)>25000:raise ValueError('Mesh triangle budget')
   index=STRtree(tris);centers=[(t.centroid.x,t.centroid.y) for t in tris];adj=[[] for _ in tris];edges={}
   for i,t in enumerate(tris):
    v=list(t.exterior.coords)[:3]
    for j in range(3):
     k=tuple(sorted((v[j],v[(j+1)%3])))
     if k in edges:
      h=edges[k];mid=tuple((u+v)/2 for u,v in zip(*k));adj[i].append((h,mid));adj[h].append((i,mid))
     else:edges[k]=i
   mesh_cache[key]=(tris,index,centers,adj)
  tris,index,centers,adj=mesh_cache[key];starts={int(i) for i in index.query(x) if tris[i].covers(x)};ends={int(i) for i in index.query(y) if tris[i].covers(y)}
  if not starts or not ends:raise ValueError('No mesh attachment')
  todo=[(0,i) for i in starts];heapq.heapify(todo);dist={i:0 for i in starts};prev={};goal=None
  while todo:
   c,i=heapq.heappop(todo)
   if c!=dist[i]:continue
   if i in ends:goal=i;break
   for j,mid in adj[i]:
    d=c+math.dist(centers[i],mid)+math.dist(mid,centers[j])
    if d<dist.get(j,math.inf):dist[j]=d;prev[j]=(i,mid);heapq.heappush(todo,(d,j))
  if goal is None:raise ValueError('Mesh disconnected')
  coords=[B];i=goal
  while i not in starts:i,mid=prev[i];coords.append(mid)
  coords.append(A);coords.reverse()
  if not all(clear(s,t) for s,t in zip(coords,coords[1:])):raise ValueError('Raw mesh invalid')
  out=[coords[0]];i=0;checks=0
  while i<len(coords)-1:
   if checks>=100000:out.extend(coords[i+1:]);break
   for j in range(len(coords)-1,i,-1):
    checks+=1
    if clear(coords[i],coords[j]):break
    if checks>=100000:j=i+1;break
   out.append(coords[j]);i=j
  coords=out
 g=LineString(coords);distance=g.distance(water.boundary)
 if not water.contains(g) or distance<margin-.001:raise ValueError('Independent margin validation failed')
 return {'mode':'paddle','from':a['id'],'to':b['id'],'water':name,'miles':g.length/1609.344,'minimumModeledMarginMeters':distance,'method':method,'geometry':mapping(transform(inverse,g))}
def carry(n,reverse=False):
 p=ports[n];a,b=(p['to'],p['from']) if reverse else (p['from'],p['to']);g=list(reversed(p['geometry'])) if reverse else p['geometry']
 return {'mode':'portage','number':n,'from':a['id'],'to':b['id'],'miles':p['miles'],'geometry':{'type':'LineString','coordinates':g},'unresolvedApproachGapsMeters':[a['gapMeters'],b['gapMeters']]}
def paddle(a,b):return route(anchors[a],anchors[b])
scenarios=[('McCargoe dock area','West Chickenbone',[carry(11),paddle('p11-b','west-chickenbone')]),('West Chickenbone','Lake Richie Canoe',[paddle('west-chickenbone','p10-a'),carry(10),paddle('p10-b','p9-a'),carry(9),paddle('p9-b','p8-a'),carry(8),paddle('p8-b','richie-canoe')]),('Lake Richie Canoe','Intermediate Lake',[paddle('richie-canoe','p3-b'),carry(3,True),paddle('p3-a','intermediate')]),('Intermediate Lake','Wood Lake',[paddle('intermediate','p2-b'),carry(2,True),paddle('p2-a','wood')]),('Wood Lake','Chippewa Harbor campground area',[paddle('wood','p4-a'),carry(4),paddle('p4-b','p5-a'),carry(5),paddle('p5-b','chippewa-area')])]
rows=[];previous=None
for i,(a,b,legs) in enumerate(scenarios,1):
 if previous is not None and previous!=legs[0]['from']:raise ValueError('Day continuity failed')
 for l,z in zip(legs,legs[1:]):
  if l['to']!=z['from']:raise ValueError('Leg continuity failed')
 previous=legs[-1]['to'];pa=sum(l['miles'] for l in legs if l['mode']=='paddle');ca=sum(l['miles'] for l in legs if l['mode']=='portage');count=sum(l['mode']=='portage' for l in legs)
 hours=pa/2.5+ca*3/2+count*10/60
 for l in legs:features.append({'type':'Feature','properties':{'day':i,'review':'candidate-only',**{k:v for k,v in l.items() if k!='geometry'}},'geometry':l['geometry']})
 rows.append({'day':i,'start':a,'end':b,'startAnchor':legs[0]['from'],'endAnchor':previous,'paddleMiles':round(pa,3),'officialPortageMiles':round(ca,3),'walkingMilesDoubleCarry':round(ca*3,3),'movementHandlingMinutes':round(hours*60),'carryCount':count,'status':'rehearsed-not-accepted'})
receipt={'status':'candidate-five-day-rehearsal','days':rows,'anchors':list(anchors.values()),'acceptedLandings':0,'acceptedOvernightApproaches':0,'notice':'Logical day continuity only. Mapped water and carry lines deliberately disconnected at unresolved access gaps. No claim of verified pickup, landing or campsite access. Time excludes access gaps, breaks, weather and permits.'}
(root/'five-day-rehearsal.json').write_text(json.dumps(receipt,indent=2));(root/'five-day-rehearsal.geojson').write_text(json.dumps({'type':'FeatureCollection','properties':{'status':'candidate-only'},'features':features},separators=(',',':')))
print(json.dumps({'status':receipt['status'],'days':rows,'maxGapMeters':max(a['gapMeters'] for a in anchors.values()),'anchors':len(anchors),'paddleMiles':round(sum(r['paddleMiles'] for r in rows),3),'carryMiles':round(sum(r['officialPortageMiles'] for r in rows),3)},indent=2))
