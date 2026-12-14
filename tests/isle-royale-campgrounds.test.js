const test=require('node:test'),assert=require('node:assert/strict'),ref=require('../public/isle-royale-map/expedition-preview/atlas-reference.json');
const expected='Beaver Island|Belle Isle|Birch Island|Caribou Island|East Chickenbone|West Chickenbone|Chippewa Harbor|Daisy Farm|North Lake Desor|South Lake Desor|Duncan Bay|Duncan Narrows|Feldtmann Lake|Grace Island|Hatchet Lake|Hay Bay|Huginnin Cove|Intermediate Lake|Island Mine|Lake Richie|Lake Richie Canoe|Lake Whittlesey|Lane Cove|Little Todd|Malone Bay|McCargoe Cove|Merritt Lane|Moskey Basin|Pickerel Cove|Rock Harbor|Siskiwit Bay|Three Mile|Todd Harbor|Tookers Island|Washington Creek|Wood Lake'.split('|');
test('NPS 36-campground inventory matches Greenstone 2026, excluding marina and dock-only rows',async()=>{const m=await import('../public/isle-royale-map/expedition-preview/campground-details.mjs'),camps=m.campgroundInventory(ref);assert.deepEqual([...camps.keys()].sort(),expected.map(m.campgroundKey).sort());assert.equal(camps.get('rock harbor').id,16723);assert.equal(camps.get('rock harbor').campground.shelters,9);assert.equal(camps.get('lake richie canoe').campground.tentSites,3);assert.equal(camps.get('mccargoe cove').campground.foodLockers,3);assert.equal(camps.get('lane cove').campground.stayLimitPeriod,'June 1–September 21');assert.ok([...camps.values()].every(p=>p.point.length===2&&p.point.every(Number.isFinite)));assert.throws(()=>m.campgroundInventory({...ref,points:ref.points.slice(1)}));});
test('facility references never create routing anchors, and missing or ambiguous candidate approaches remain unavailable',async()=>{const m=await import('../public/isle-royale-map/expedition-preview/campground-details.mjs'),record=m.campgroundInventory(ref).get('lake richie canoe'),p={id:'candidate',name:'Lake Richie Canoe (candidate)',kind:'campground',point:[48,-88],candidate:true};assert.equal(m.candidateCampApproach(null,record),null);assert.equal(m.candidateCampApproach({places:new Map()},record),null);assert.equal(m.candidateCampApproach({places:new Map([[p.id,p]])},record),p);assert.equal(m.candidateCampApproach({places:new Map([[p.id,p],['duplicate',{...p,id:'duplicate'}]])},record),null);assert.equal(m.candidateCampApproach({places:new Map([[p.id,{...p,kind:'dock'}]])},record),null);assert.notDeepEqual(p.point,record.point);});

test('each of 36 map records resolves to one trip start including five trail-only stops',async()=>{
 const {withCampStops}=await import('../public/isle-royale-map/expedition-preview/camp-stops.mjs');
 const {candidateCampApproach,campgroundInventory}=await import('../public/isle-royale-map/expedition-preview/campground-details.mjs');
 const {hikingMatrix}=await import('../public/assets/isle-royale-expedition-engine.mjs');
 const {newTrip,startTrip,requestExtension,appendExtension,tripSummary,endDay}=await import('../public/assets/isle-royale-trip-editor.mjs');
 const {candidateIntent,rebuildCandidateTrip,campHike,sketchGeoJSON,sketchGPX}=await import('../public/assets/isle-royale-sketch-edit.mjs');
 const trails=require('../public/isle-royale-map/data/isle-royale-trail-mileage-2026.json');
 const places=['West Chickenbone','Lake Richie Canoe','Intermediate Lake','Wood Lake'].map(name=>({name:name+' (candidate)',kind:'campground',id:name,point:[48,-88],evidenceId:'fixture'}));
 const bundle=withCampStops({places},trails);
 const index=(list,trailOnly)=>new Map(list.map(p=>[p.id,{...p,candidate:true,trailOnly}]));
 const network={places:index(bundle.places,false),trailStops:index(bundle.trailStops,true),trails:hikingMatrix(trails),ports:new Map(),sketch:true,revision:'fixture'};
 assert.equal(network.places.size,31);
 assert.equal(network.trailStops.size,5);
 const ids=new Set(),start=p=>startTrip(newTrip({walk:2.5},{sketch:true}),p);
 for(const record of campgroundInventory(ref).values()){
  const p=candidateCampApproach(network,record);
  assert.ok(p,record.name);
  ids.add(p.id);
  assert.equal(tripSummary(start(p))[0].start.id,p.id);
  if(!p.trailOnly)assert.notDeepEqual(p.point,record.point);
 }
 assert.equal(ids.size,36);
 const from=network.trailStops.get('camp-14643'),to=network.trailStops.get('camp-14738'),trip=start(from);
 const next=appendExtension(trip,requestExtension(trip,to),campHike(network,from,to));
 assert.equal(next.status,'ok');
 const doc=candidateIntent(endDay(next.trip,{overnightCandidate:true}),network.revision);
 const restored=rebuildCandidateTrip(network,doc),[row]=tripSummary(restored);
 assert.equal(row.hike,5.5);
 assert.equal(row.paddle,0);
 assert.equal(row.hours,2.2);
 assert.equal(row.overnightCandidate,true);
 assert.equal(sketchGeoJSON(restored,network.revision).features[0].geometry,null);
 assert.doesNotMatch(sketchGPX(restored,network.revision),/<trkpt/);
 assert.throws(()=>campHike(network,from,network.places.get('camp-16071')));
 doc.days[0].steps[0].to.point[1]+=0.1;
 assert.throws(()=>rebuildCandidateTrip(network,doc),/anchor changed/);
});
