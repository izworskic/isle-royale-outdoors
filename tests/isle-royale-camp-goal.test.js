import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {nextCampGoal} from '../public/isle-royale-map/expedition-preview/camp-goal.mjs';
import {journeyDecision} from '../public/isle-royale-map/expedition-preview/journey-flow.mjs';

const point=(id,waterId)=>({id,waterId});
const ports=new Map([
 ['p11',{number:11,entry:point('p11a','McCargoe'),exit:point('p11b','Chickenbone')}],
 ['p10',{number:10,entry:point('p10a','Chickenbone'),exit:point('p10b','Livermore')}]
]);
const places=new Map([['camp',{id:'camp',name:'Destination Camp',waterId:'Livermore'}]]);
const goal={id:'camp',name:'Destination Camp',carries:['p11','p10']};

test('a multi-carry campsite intent is advanced only by actual explicit carry completion',()=>{
 const before=structuredClone(goal);
 const first=nextCampGoal({goal,current:point('start','McCargoe'),places,ports});
 assert.equal(first.kind,'portage');assert.equal(first.portId,'p11');
 assert.equal(first.from.id,'p11a');assert.equal(first.to.id,'p11b');
 const still=nextCampGoal({goal,current:point('new-end','Chickenbone'),places,ports});
 assert.equal(still.portId,'p11','unconfirmed portages must not vanish');
 const confirmed={...goal,carries:goal.carries.filter(id=>id!=='p11')};
 const second=nextCampGoal({goal:confirmed,current:point('new-end','Chickenbone'),places,ports});
 assert.equal(second.portId,'p10');assert.equal(second.number,10);
 assert.equal(nextCampGoal({goal:{...goal,carries:[]},current:point('new-end','Chickenbone'),places,ports}).kind,'unconnected');
 assert.equal(nextCampGoal({goal:{...confirmed,carries:[]},current:point('at-water','Livermore'),places,ports}).kind,'camp');
 assert.equal(nextCampGoal({goal:{...confirmed,carries:[]},current:point('camp','Livermore'),places,ports}).kind,'at-camp');
 assert.deepEqual(goal,before,'planning intent not mutated by guide');
});

test('no invented destination or portage when the evidence is missing',()=>{
 assert.equal(nextCampGoal({goal,current:point('start','McCargoe'),places:new Map(),ports}),null);
 assert.equal(nextCampGoal({goal,current:point('start','unrelated'),places,ports}).kind,'unconnected');
 assert.equal(nextCampGoal({goal:{...goal,carries:['missing']},current:point('start','McCargoe'),places,ports}).kind,'unconnected');
 assert.equal(nextCampGoal({goal,current:null,places,ports}),null);
});

test('the second carry endpoint remains a distinct mandatory human action',async()=>{
 const first=journeyDecision({loaded:true,started:true,legs:1,goal:{kind:'portage',name:'Destination Camp',number:11}});
 assert.equal(first.action,'goalPortage');
 const second=journeyDecision({loaded:true,started:true,selectedPortage:true,portageNumber:11});
 assert.equal(second.action,'confirmPortage');
 assert.match(second.message,/not verified landings/);
 assert.equal(journeyDecision({loaded:true,started:true,selectedPortage:true,portageManual:true}).action,'map');
 assert.equal(journeyDecision({loaded:true,started:true,legs:1,goal:{kind:'camp',name:'Destination Camp'}}).action,'goalCamp');
 assert.equal(journeyDecision({loaded:true,started:true,legs:1,goal:{kind:'unconnected',name:'Destination Camp'}}).action,'map');
 assert.equal(journeyDecision({loaded:true,started:true,ended:true,goal:{kind:'camp',name:'Destination Camp'}}).action,'next');
 const ui=await readFile('public/isle-royale-map/expedition-preview/journey-ui.mjs','utf8');
 const planner=await readFile('public/isle-royale-map/expedition-preview/planner.mjs','utf8');
 assert.ok(ui.includes("case 'confirmPortage':if(!$('confirm-portage-end').disabled)$('confirm-portage-end').click()"));
 assert.ok(planner.includes('selectPortageEnd(port,step.from,step.to)'));
 assert.ok(planner.includes('if(p.guidedCarryId&&campGoal)'));
 assert.ok(planner.includes("button.dataset.campAction=closeDay?'end-day':'waypoint'"));
 assert.ok(!ui.includes("postMessage({id"),'presentation controller never commands the worker directly');
});
