// Run after npm run vercel-build. Test the deployed water masks, worker inputs
// and saved-plan format, including manual carries with no geographic track.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {traces} from '../dist/isle-royale-map/planner/portage-traces.mjs';
import {compilePaddleNetwork,crossPortage} from '../dist/isle-royale-map/planner/engine/isle-royale-paddle-network.mjs';
import {newTrip,startTrip,requestExtension,appendExtension,tripSummary} from '../dist/isle-royale-map/planner/engine/isle-royale-trip-editor.mjs';
import {manualCrossing,candidateIntent,rebuildCandidateTrip,sketchGPX,sketchGeoJSON} from '../dist/isle-royale-map/planner/engine/isle-royale-sketch-edit.mjs';
const read=async path=>JSON.parse(await readFile(new URL('../dist/isle-royale-map/'+path,import.meta.url),'utf8'));
const official=await read('data/official-portages-2026.json');
const bundle=await read('planner/coastal-preview-network.json');
bundle.portages.push(...traces);
const network=compilePaddleNetwork(bundle,official,{sketch:true});
assert.equal(network.ports.size,13);
assert.equal(network.manualCarries.size,3);
// Arbitrary water taps for testing, never inputs to the map or suggested landings.
const taps={
 6:[['superior-south-shore',48.0269458,-88.6623771],['lake-richie',48.0327459,-88.6899932]],
 12:[['superior-north-shore',48.1236275,-88.6520267],['superior-north-shore',48.1244819,-88.6528195]],
 16:[['superior-northeastern',48.1348453,-88.5162852],['superior-northeastern',48.1315866,-88.5141033]]
};
for(const {number,id,distance_miles} of official.portages){
 const port=network.ports.get(id);
 const pair=port?[port.entry,port.exit]:taps[number].map(([waterId,...point],i)=>network.point({id:'waypoint-'+i,waterId,point}));
 for(const [from,to] of [pair,[...pair].reverse()]){
  const result=port?crossPortage(network,from,id,{entryId:from.id}):manualCrossing(network,from,to,id);
  assert.equal(result.status,'ok',id);
  const initial=startTrip(newTrip({},{sketch:true}),from);
  const {trip,status}=appendExtension(initial,requestExtension(initial,to),result);
  assert.equal(status,'ok',id);
  const restored=rebuildCandidateTrip(network,candidateIntent(trip,network.revision));
  assert.equal(tripSummary(restored)[0].portage,distance_miles);
  assert.deepEqual(tripSummary(restored)[0].end.point,to.point);
  const geo=sketchGeoJSON(restored,network.revision).features[0];
  assert.equal(geo.properties.navigationGrade,false);
  if(!port){
   assert.equal(geo.geometry,null);
   assert.doesNotMatch(sketchGPX(restored,network.revision),/<trkpt/);
   assert.throws(()=>manualCrossing(network,from,from,id));
  }else{
   assert.deepEqual(geo.geometry.coordinates[0],[...result.legs[0].geometry[0]].reverse());
   assert.throws(()=>manualCrossing(network,from,to,id));
  }
 }
 console.log('P'+number,id,port?'mapped':'manual','both directions OK');
}
