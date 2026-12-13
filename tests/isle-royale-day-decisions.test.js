import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compilePaddleNetwork,paddleBetween,crossPortage,expeditionRoute,reachableCamps} from '../public/assets/isle-royale-paddle-network.mjs';
import {newTrip,startTrip,appendExtension,requestExtension,tripSummary,endDay,updatePace,splitSketchDay,joinSketchDays,requestViaEdit} from '../public/assets/isle-royale-trip-editor.mjs';
import {candidateIntent,rebuildCandidateTrip,sketchGeoJSON} from '../public/assets/isle-royale-sketch-edit.mjs';
import {compareExpeditionRoutes} from '../public/assets/isle-royale-expedition-decisions.mjs';
import {dayEffort,overnightStatusLabel} from '../public/assets/isle-royale-expedition-brief.mjs';
import {fieldNotebook} from '../public/assets/isle-royale-field-notebook.mjs';

const official=JSON.parse(readFileSync(new URL('../public/isle-royale-map/data/official-portages-2026.json',import.meta.url)));
const data=JSON.parse(readFileSync(new URL('../public/isle-royale-map/expedition-preview/interactive-rehearsal-network.json',import.meta.url)));
const network=compilePaddleNetwork(data,official,{sketch:true});
const camp=id=>network.places.get(id);
const opts={step:20,shoreWeight:0,maxChecks:100000000,maxExpanded:20000};
const start=camp('richie-canoe'),finish=camp('intermediate');
const carry='intermediate-lake-lake-richie';
function add(trip,to,r){
 const a=appendExtension(trip,requestExtension(trip,to),r);
 assert.equal(a.status,'ok');
 return a.trip;
}
function crossing(){
 let trip=startTrip(newTrip({},{sketch:true}),start);
 const r=crossPortage(network,start,carry,opts);
 trip=add(trip,r.destination,r);
 trip=add(trip,finish,paddleBetween(network,r.destination,finish,opts));
 trip.days[0].notes='On the water';
 return endDay(trip,{finish:true});
}

test('one search matches separate camp routes without choosing carries for the paddler',()=>{
 const options={hoursRemaining:4,waterOptions:opts,prefs:{carries:2}};
 const from=camp('arrival');
 const group=reachableCamps(network,from,options);
 assert.equal(group.results.length,4);
 assert.equal(group.coverage,'evaluated');
 let separate=0;
 for(const c of group.results){
  const single=expeditionRoute(network,from,camp(c.id),options);
  assert.equal(single.status,'ok');
  separate+=single.searches;
  assert.ok(Math.abs(single.metrics.hours-c.hours)<1e-9);
  assert.deepEqual(c.carries,single.legs.filter(l=>l.mode==='portage').map(l=>l.officialPortageId));
  assert.equal(c.status,c.hours<=4?'within-budget':'outside-estimated-budget');
 }
 assert.ok(group.searches<separate);
 assert.deepEqual(group.results.find(c=>c.id==='wood').carries.map(id=>network.ports.get(id).number),[11,10,9,8,3,2]);
 const limited=reachableCamps(network,from,{...options,maxTotalSearches:1});
 assert.equal(limited.coverage,'partial');
 assert.equal(limited.searches,1);
 assert.ok(limited.results.every(c=>c.status==='budget-exceeded'));
 const blocked=reachableCamps(network,start,{...options,avoidPortages:[carry]});
 assert.equal(blocked.results.find(c=>c.id==='intermediate').status,'no-verified-connection');
 assert.equal(blocked.results.find(c=>c.id==='richie-canoe').hours,0);
});

test('split and rejoin retain exact geometry, finish, source gaps and notes',()=>{
 const original=crossing(),split=splitSketchDay(original,0,1);
 assert.equal(original.days.length,1);
 assert.ok(split.finished);
 assert.equal(split.days.length,2);
 assert.deepEqual(split.days[0].waypoints.at(-1),split.days[1].waypoints[0]);
 assert.deepEqual(split.days.flatMap(d=>d.legs),original.days[0].legs);
 assert.equal(overnightStatusLabel(tripSummary(split)),'Not selected');
 assert.equal(split.days[0].notes,'On the water');
 split.days[1].notes='Lunch';
 const joined=joinSketchDays(split,0);
 assert.equal(joined.days[0].notes,'On the water\n\nLunch');
 assert.deepEqual(sketchGeoJSON(joined,network.revision),sketchGeoJSON(original,network.revision));
 assert.throws(()=>splitSketchDay(original,0,2));
 assert.throws(()=>joinSketchDays(original,0));
 assert.throws(()=>splitSketchDay({...original,sketch:false},0,1));
 split.days[1].notes='x'.repeat(5000);
 assert.throws(()=>joinSketchDays(split,0),/5,000/);
});

test('reloading a trip that finishes at a candidate camp never adds a night',()=>{
 const original=crossing();
 const restored=rebuildCandidateTrip(network,candidateIntent(original,network.revision),opts);
 assert.equal(overnightStatusLabel(tripSummary(restored)),'Not selected');
 const book=fieldNotebook(restored,network.revision);
 assert.match(book,/Candidate-only planning sketch/);
 assert.match(book,/Omitted approach gaps/);
 assert.match(book,/Final endpoint only/);
 assert.match(book,/On the water/);
 assert.equal((book.match(/<polyline /g)??[]).length,restored.days[0].legs.length);
});

test('effort separates return walks and handling and never changes the water path',()=>{
 const trip=crossing(),rows=tripSummary(trip);
 const double=dayEffort(rows,trip.prefs).longest;
 assert.ok(Math.abs(double.walk-.9)<1e-9);
 assert.ok(Math.abs(double.handling-10/60)<1e-9);
 const single=updatePace(trip,{carries:1});
 assert.ok(Math.abs(dayEffort(tripSummary(single),single.prefs).longest.walk-.3)<1e-9);
 assert.deepEqual(single.days,trip.days);
 assert.equal(dayEffort([],trip.prefs).longest,null);
});

test('inland shoreline choice survives reload, via insertion and a change in pace',()=>{
 const to=network.ports.get(carry).exit;
 const result=compareExpeditionRoutes(network,start,to,{sameWaterOnly:true,waterOptions:opts});
 assert.deepEqual(result.results.map(r=>r.id),['shoreline','distance']);
 const shore=result.results[0];
 assert.equal(shore.status,'ok');
 const trip=add(startTrip(newTrip({},{sketch:true}),start),to,shore.route);
 const intent=candidateIntent(updatePace(trip,{paddle:3}),network.revision);
 assert.equal(intent.days[0].steps[0].preference,'shoreline');
 const restored=rebuildCandidateTrip(network,intent,opts);
 assert.deepEqual(restored.days,trip.days);
 const point=network.point({id:'via',point:shore.route.legs[0].geometry[1],waterId:start.waterId});
 assert.deepEqual(requestViaEdit(restored,0,1,'insert',point).preferences,['shoreline','shoreline']);
 intent.days[0].steps[0].preference='unknown';
 assert.throws(()=>rebuildCandidateTrip(network,intent,opts),/Invalid route preference/);
});

test('75-day candidate trip with rest days stays restorable',()=>{
 const doc=candidateIntent(crossing(),network.revision);
 doc.finished=false;
 for(let i=1;i<75;i++)doc.days.push({restDay:true,ended:true,steps:[],notes:'Rest '+i});
 const trip=rebuildCandidateTrip(network,doc,opts);
 assert.equal(trip.days.length,75);
 assert.equal(trip.days.at(-1).notes,'Rest 74');
 assert.equal(trip.days.filter(d=>d.restDay).length,74);
});
