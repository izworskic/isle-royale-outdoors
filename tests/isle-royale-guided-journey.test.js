import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {journeyDecision} from '../public/isle-royale-map/expedition-preview/journey-flow.mjs';

test('guided journey exposes the next valid human task without modifying trip state',()=>{
 const cases=[
  [{},'Loading places…',null,1],
  [{loaded:true},'Choose starting place','place',1],
  [{loaded:true,started:true},'Choose next stop','place',2],
  [{loaded:true,started:true,legs:2,canFindCamps:true},'Compare reachable camps','camps',3],
  [{loaded:true,started:true,legs:2,canFindCamps:false},'Choose a campground','place',3],
  [{loaded:true,started:true,legs:2,atCamp:true},'End day at this campground','end',3],
  [{loaded:true,started:true,legs:2,ended:true},'Start next day','next',3],
  [{loaded:true,started:true,finished:true},'Review & save trip','save',4],
  [{loaded:true,started:true,selectedPortage:true,portageNumber:11},'Confirm opposite end of P11','confirmPortage',2],
  [{loaded:true,started:true,pending:true},'Calculating…',null,2]
 ];
 for(const [input,label,action,step] of cases){
  const snapshot=structuredClone(input),result=journeyDecision(input);
  assert.equal(result.primary,label);assert.equal(result.action,action);assert.equal(result.step,step);
  assert.deepEqual(input,snapshot,'guide calculation does not modify the input');
 }
});

test('guide is above logistics and preserves all original planner action IDs',async()=>{
 const html=await readFile('public/isle-royale-map/expedition-preview/planner.html','utf8');
 const js=await readFile('public/isle-royale-map/expedition-preview/planner.mjs','utf8');
 const css=await readFile('public/isle-royale-map/expedition-preview/workspace-design.css','utf8');
 const ui=await readFile('public/isle-royale-map/expedition-preview/journey-ui.mjs','utf8');
 for(const id of ['journey','journey-title','journey-primary','journey-secondary','journey-step-start','journey-step-route','journey-step-camp','journey-step-review','places-panel','place-choice','place-filter','go-place','save-panel'])
  assert.equal((html.match(new RegExp('id="'+id+'"','g'))??[]).length,1,'exactly one #'+id);
 assert.ok(html.indexOf('id="journey"')<html.indexOf('id="transport-panel"'),'trip building precedes optional logistics');
 assert.ok(html.indexOf('id="places-panel"')<html.indexOf('id="transport-panel"'),'camp picker is accessible before logistics');
 assert.ok(html.indexOf('id="camp-results"')<html.indexOf('id="transport-panel"'),'camp comparison appears with guided controls');
 assert.equal((html.match(/id="camp-results"/g)??[]).length,1,'one camp result region');
 assert.ok(js.includes('createJourneyUI('),'planner wires real editor state into guide');
 assert.ok(ui.includes('journeyDecision('),'guide derives decisions from planner state');
 assert.ok(ui.includes("case 'end':$('end').click()"),'end-day guide uses existing editor');
 assert.ok(ui.includes("case 'next':$('next').click()"),'next-day guide uses existing editor');
 assert.ok(ui.includes("case 'save':$('save-panel').open=true"),'save guide opens real export controls');
 assert.ok(ui.includes("case 'finish':$('finish').click()"),'finish action preserves original day editor');
 assert.ok(css.includes('.journey{'),'journey has dedicated layout');
});
