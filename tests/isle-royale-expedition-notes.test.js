import test from 'node:test';
import assert from 'node:assert/strict';
import {newTrip,startTrip,requestExtension,appendExtension,endDay,nextDay} from '../public/assets/isle-royale-trip-editor.mjs';
import {candidateIntent} from '../public/assets/isle-royale-sketch-edit.mjs';
import {snapshotTrip} from '../public/assets/isle-royale-trip-persistence.mjs';
import {fieldNotebook} from '../public/assets/isle-royale-field-notebook.mjs';
import {overnightStatusLabel} from '../public/assets/isle-royale-expedition-brief.mjs';

const start={id:'note-start',waterId:'interior-lake',point:[48.01,-88.90],evidenceId:'fixture:water',candidate:true};
const finish={id:'note-finish',waterId:'interior-lake',point:[48.02,-88.89],evidenceId:'fixture:water',candidate:true};

function candidateTrip(){
 let trip=startTrip(newTrip({}, {sketch:true}),start);
 const request=requestExtension(trip,finish);
 const appended=appendExtension(trip,request,{status:'ok',legs:[{
  mode:'paddle',from:start.id,to:finish.id,geometry:[start.point,finish.point],miles:1,evidenceId:'fixture:water'
 }]});
 assert.equal(appended.status,'ok');
 return appended.trip;
}

test('day field notes survive candidate-plan serialization and render safely in the offline notebook',()=>{
 const trip=candidateTrip();
 trip.days[0].notes='Launch notes & weather\nCheck pickup with operator';
 const plan=candidateIntent(trip,'fixture-network-v1');
 assert.equal(plan.days[0].notes,trip.days[0].notes);
 const notebook=fieldNotebook(trip,'fixture-network-v1');
 assert.match(notebook,/Launch notes &amp; weather<br>Check pickup with operator/);
 assert.doesNotMatch(notebook,/Launch notes & weather/);
});

test('new travel days start with independent empty field notes',()=>{
 let trip=candidateTrip();
 trip.days[0].notes='Day one notes';
 trip=endDay(trip);
 trip=nextDay(trip);
 assert.equal(trip.days[0].notes,'Day one notes');
 assert.equal(trip.days[1].notes,'');
});

test('ordinary expedition snapshots retain day field notes',()=>{
 const acceptedStart={id:'accepted-start',waterId:'interior-lake',point:[48.01,-88.90],evidenceId:'fixture:accepted'};
 let trip=startTrip(newTrip(),acceptedStart);
 trip.days[0].notes='Confirm permit details';
 const snapshot=snapshotTrip(trip,'reviewed-network-v1');
 assert.equal(snapshot.trip.days[0].notes,'Confirm permit details');
});

test('custom day endpoints are never counted as overnight stops',()=>{
 const custom={ended:true,endIsDesignatedCampground:false,overnightVerified:false,overnightCandidate:false};
 const designatedDayEndpoint={ended:true,endIsDesignatedCampground:true,overnightVerified:false,overnightCandidate:false};
 assert.equal(overnightStatusLabel([custom]),'Not selected');
 assert.equal(overnightStatusLabel([designatedDayEndpoint]),'Not selected');
});

test('overnight summary distinguishes NPS designation from unverified candidate stops',()=>{
 assert.equal(overnightStatusLabel([{overnightVerified:true}]),'1 NPS-designated');
 assert.equal(overnightStatusLabel([{overnightCandidate:true}]),'1 candidate · unverified');
 assert.equal(overnightStatusLabel([{overnightVerified:true},{overnightCandidate:true}]),'1 NPS-designated · 1 candidate · unverified');
});
