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
def add_anchor(id,water,ref,kind,source,approach=None):
 p=Point(*project(*ref));choices=cores[water];i=min(range(len(choices)),key=lambda i:choices[i].distance(p));core=choices[i];interior=core.buffer(-.05)
 if interior.is_empty:raise ValueError('No core interior '+id)
 q=nearest_points(p,interior)[1] if approach is None else Point(*project(*approach))
 if not interior.contains(q) and approach is not None:raise ValueError('Image-derived approach outside original water core '+id)
 gap=p.distance(q)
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
 f=poi[oid]
 if id=='chippewa-area':
  # USGS export returned extent, artifact 16118229857 (image chippewa-area.png,
  # sha256 a8c3180a40130325d1e57fb6ee9313b8ed6c8f4908c55b9fb727c9e749b83d9e).
  # Original POI overlaps the visible dock. The candidate point is beside it
  # in visible open water, 11.89 m inside federal NHD and 11.17 m inside the
  # local NOAA-supported water face. This is NOT a verified landing.
  add_anchor(id,w,f['geometry']['coordinates'],'facility-reference',
   'NPS national POI OBJECTID 16059; USGS returned-extent imagery artifact 16118229857; NOAA comparison artifact 16117024194; image-derived unaccepted water hypothesis',
   [-88.65037384382633,48.02887400722727])
 else:add_anchor(id,w,f['geometry']['coordinates'],'facility-reference',f'NPS national POI OBJECTID {oid}; arbitrary point, unknown accuracy')
# The mapped portage endpoint p11-a is NOT the passenger ferry dock.
# Actual dock structure is visible in USGS p11-a.png, artifact 16118229857,
# SHA256 aa68eff711adfab4ca84733d2767e2982796328bd7e5e9d69ff1439dd1371e5b.
# NOAA's 2009 line and the image show water that NHD excludes near the dock.
# Use a separate conservative water-approach hypothesis in both water models,
# 6.01 m inside NHD, approximately 18.29 m from the visible dock tip.
# Keep the unsolved gap explicit, never draw or claim a verified connection.
add_anchor('arrival','McCargoe Cove',[-88.7081236514101,48.08729591905469],
 'image-dock-reference','NPS POI OBJECTID 14986 (campground area); USGS returned-extent image artifact 16118229857; NOAA comparison artifact 16117024194; unaccepted dock-area water hypothesis',
 [-88.70788436816181,48.08725903284128])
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
scenarios=[('McCargoe dock area','West Chickenbone',[paddle('arrival','p11-a'),carry(11),paddle('p11-b','west-chickenbone')]),('West Chickenbone','Lake Richie Canoe',[paddle('west-chickenbone','p10-a'),carry(10),paddle('p10-b','p9-a'),carry(9),paddle('p9-b','p8-a'),carry(8),paddle('p8-b','richie-canoe')]),('Lake Richie Canoe','Intermediate Lake',[paddle('richie-canoe','p3-b'),carry(3,True),paddle('p3-a','intermediate')]),('Intermediate Lake','Wood Lake',[paddle('intermediate','p2-b'),carry(2,True),paddle('p2-a','wood')]),('Wood Lake','Chippewa Harbor campground area',[paddle('wood','p4-a'),carry(4),paddle('p4-b','p5-a'),carry(5),paddle('p5-b','chippewa-area')])]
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

# Build an isolated, non-release interactive test input. The accepted-network
# compiler must reject this artifact without the explicit rehearsal mode.
import hashlib,re
review={'review':'candidate-only'}
used={a['water'] for a in anchors.values()}
waterrows={}
for row in queue['water']:
 if row['name'] not in used or row['status']!='candidate-water':continue
 name=row['name'];f=read('island-review-queue/'+row['file']);g=shape(f['geometry'])
 parts=list(g.geoms) if g.geom_type=='MultiPolygon' else [g]
 points=[Point(a['point']) for a in anchors.values() if a['water']==name]
 matches=[p for p in parts if all(p.contains(q) for q in points)]
 if len(matches)!=1:raise ValueError('No unique original water component '+name)
 id=re.sub(r'[^a-z0-9]+','-',name.lower()).strip('-')
 aliases={'Siskiwit Lake':['Wood Lake'],'Lake LeSage':['LeSage Lake']}.get(name,[])
 waterrows[name]={'id':id,'name':name,'candidateAliases':aliases,'source':'USGS NHD original source mask','artificialClip':bool(f['properties'].get('clipBounds') or f['properties'].get('artificialClip')),'rings':mapping(matches[0])['coordinates'],'evidenceId':'NHD-candidate:'+id,**review}
def latlon(p):return [p[1],p[0]]
def point(id):
 a=anchors[id]
 return {'id':id,'waterId':waterrows[a['water']]['id'],'point':latlon(a['point']),'evidenceId':a['source'],**review}
official=json.loads(Path('public/isle-royale-map/data/official-portages-2026.json').read_text())
facts={p['number']:p for p in official['portages']}
portrows=[]
def physical(name):return {'Wood Lake':'Siskiwit Lake','LeSage Lake':'Lake LeSage'}.get(name,name)
for n,p in sorted(ports.items()):
 fact=facts[n];a,b=p['from'],p['to'];g=p['geometry']
 if (a['water'],b['water'])==(physical(fact['to']),physical(fact['from'])):a,b=b,a;g=list(reversed(g))
 if (a['water'],b['water'])!=(physical(fact['from']),physical(fact['to'])):raise ValueError('Carry identity mismatch '+str(n))
 portrows.append({'officialPortageId':fact['id'],'entry':point(a['id']),'exit':point(b['id']),'geometry':[latlon(v) for v in g],'evidenceId':'NPS-carry-candidate:'+str(n),**review})
places=[{**point('arrival'),'id':'arrival','name':'McCargoe dock area (candidate)','kind':'dock'}]
for id,name in [('west-chickenbone','West Chickenbone'),('richie-canoe','Lake Richie Canoe'),('intermediate','Intermediate Lake'),('wood','Wood Lake'),('chippewa-area','Chippewa Harbor area')]:
 places.append({**point(id),'name':name+' (candidate)','kind':'pickup' if id=='chippewa-area' else 'campground','overnightCandidate':id!='chippewa-area'})
bundle={'schemaVersion':1,'purpose':'geographic-rehearsal-not-release','evidenceId':'NPS-USGS-candidate-rehearsal',**review,'water':list(waterrows.values()),'portages':portrows,'places':places}
bundle['revision']='rehearsal-'+hashlib.sha256(json.dumps(bundle,sort_keys=True).encode()).hexdigest()[:20]
def hav(a,b):
 r=math.pi/180;dy=(b[0]-a[0])*r;dx=(b[1]-a[1])*r
 h=math.sin(dy/2)**2+math.cos(a[0]*r)*math.cos(b[0]*r)*math.sin(dx/2)**2
 return 2*6371008.8*math.asin(math.sqrt(min(1,h)))/1609.344
routes=[]
for f in features:
 p=f['properties']
 if p.get('mode')!='paddle':continue
 a,b=p['from'],p['to'];geo=[latlon(v) for v in f['geometry']['coordinates']];geo[0]=point(a)['point'];geo[-1]=point(b)['point']
 miles=sum(hav(x,y) for x,y in zip(geo,geo[1:]));ev=waterrows[p['water']]['evidenceId']
 for x,y,g in [(a,b,geo),(b,a,list(reversed(geo)))]:
  routes.append({'from':x,'to':y,'leg':{'mode':'paddle','from':x,'to':y,'geometry':g,'miles':miles,'evidenceId':ev}})
bundle['precomputed']={'schemaVersion':1,'networkRevision':bundle['revision'],'waterOptions':{'step':20,'shoreWeight':0,'maxChecks':100000000,'maxExpanded':20000},'routes':routes}
(root/'interactive-rehearsal-network.json').write_text(json.dumps(bundle,separators=(',',':')))
print(json.dumps({'rehearsalNetwork':bundle['revision'],'waterComponents':len(waterrows),'portages':len(portrows),'candidatePlaces':len(places),'precomputedRoutes':len(routes),'acceptedLandings':0},indent=2))
