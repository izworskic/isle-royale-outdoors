const test=require('node:test'),assert=require('node:assert/strict');

const trip=(leg)=>({
 planning:true,finished:false,
 prefs:{paddle:2.5,walk:2,hike:2,carries:2,handling:10},
 days:[{
  waypoints:[
   {id:'start',name:'Intermediate Lake',point:[48.03,-88.72]},
   {id:'end',name:'Lake Richie',point:[48.04,-88.69]}
  ],
  legs:[leg],ended:false
 }]
});
const portage={
 mode:'portage',from:'start',to:'end',miles:0.6,
 geometry:[[48.03,-88.72],[48.04,-88.69]],
 evidenceId:'nps-portage-3-source-2026',
 officialPortageId:'intermediate-lake-lake-richie',
 planningEstimate:true,
 fromPoint:[48.03,-88.72],toPoint:[48.04,-88.69],
 accessGapsMeters:[14.2,30.23]
};

test('planning field notebook preserves each omitted carry gap and source evidence ID',async()=>{
 const {fieldNotebook}=await import('../public/assets/isle-royale-field-notebook.mjs');
 const html=fieldNotebook(trip(portage),'planning-revision-1');
 assert.match(html,/Approximate planning geography/);
 assert.match(html,/Omitted approach gaps/);
 assert.match(html,/entry 14\.2 m \+ exit 30\.2 m \(44\.4 m total\)/);
 assert.match(html,/not drawn or included in mapped mileage/);
 assert.match(html,/Source evidence ID: nps-portage-3-source-2026/);
 assert.match(html,/intermediate-lake-lake-richie/);
});

test('planning field notebook fails closed when carry gap or source evidence is missing',async()=>{
 const {fieldNotebook}=await import('../public/assets/isle-royale-field-notebook.mjs');
 const incomplete={...portage,accessGapsMeters:undefined,evidenceId:undefined};
 const html=fieldNotebook(trip(incomplete),'planning-revision-1');
 assert.match(html,/APPROACH GAP DATA UNAVAILABLE/);
 assert.match(html,/Source evidence reference unavailable/);
});

test('offline field notebook distinguishes a custom day endpoint from an overnight campground',async()=>{
 const {fieldNotebook}=await import('../public/assets/isle-royale-field-notebook.mjs');
 const draft=trip(portage);
 draft.days[0].ended=true;
 draft.days[0].overnightVerified=false;
 const html=fieldNotebook(draft,'planning-revision-1');
 assert.match(html,/Day endpoint only/);
 assert.match(html,/not a designated overnight campground/);
});

test('finished designated campground endpoint is not mislabeled as a custom stop',async()=>{
 const {fieldNotebook}=await import('../public/assets/isle-royale-field-notebook.mjs');
 const draft=trip(portage);
 draft.days[0].ended=true;
 draft.days[0].overnightVerified=false;
 draft.days[0].waypoints.at(-1).kind='campground';
 draft.days[0].waypoints.at(-1).overnight=true;
 const html=fieldNotebook(draft,'planning-revision-1');
 assert.match(html,/Designated campground endpoint/);
 assert.doesNotMatch(html,/Day endpoint only/);
});
