// Official campground facts and approximate NPS facility references are informational.
// Never construct a route waypoint from a facility reference or infer a landing.
import {cleanName} from './access-symbols.mjs';
const aliases=new Map([['desor n','north lake desor'],['north desor','north lake desor'],['desor s','south lake desor'],['south desor','south lake desor'],['chickenbone e','east chickenbone'],['chickenbone w','west chickenbone'],['lake richie/canoe','lake richie canoe'],['duncan bay narrows','duncan narrows'],['washington creek (windigo/ozaagaateng)','washington creek'],['mccargoe','mccargoe cove']]);
export function campgroundKey(name){const key=cleanName(name??'').replace(/ campground$/i,'').trim().toLowerCase();return aliases.get(key)??key;}
export function campgroundInventory(ref){
 const records=ref.points.filter(p=>p.kind==='camp');
 const byName=new Map(records.map(p=>[campgroundKey(p.name),p]));
 if(ref.campgroundSource?.count!==36||records.length!==36||byName.size!==36||records.some(p=>!p.campground||!['S','F','CR','S-W'].includes(p.campground.fireCode)||!['stayLimitNights','tentSites','shelters','groupSites','foodLockers'].every(k=>Number.isInteger(p.campground[k])&&p.campground[k]>=0)))throw Error('Incomplete official campground inventory');
 return byName;
}
export function candidateCampApproach(network,record){
 if(!record||!network)return null;
 const matches=[...network.places.values(),...(network.trailStops?.values()??[])].filter(p=>p.kind==='campground'&&campgroundKey(p.name)===campgroundKey(record.name));
 return matches.length===1?matches[0]:null;
}
const fireText={S:'Stove only',F:'Provided fire ring or grill',CR:'Community fire ring only','S-W':'Stove only'};
export function campgroundDetails(record,{name,endpoint=false,trailOnly=false,approach=false,candidate=true}={}){
 const box=document.createElement('section');box.className='campground-info';box.dataset.campgroundName=record?.name??name??'';
 const title=document.createElement('strong');title.className='campground-info-title';title.textContent=(record?.name??name??'Campground')+(endpoint?' · Day endpoint':' · Campground');box.append(title);
 const p=document.createElement('p');p.className='campground-info-note';p.textContent=trailOnly?'Trail only · NPS hiking mileage between camps. No paddle route or trail line.':endpoint?(candidate?'Estimated water approach only. Landing and overnight access unverified.':'Planning endpoint; confirm actual landing and overnight rules.'):approach?(candidate?'Candidate water approach. Landing and overnight access unverified.':'Planning approach; verify actual access.'):'NPS facility reference only. Not a routing waypoint or verified landing.';box.append(p);
 const c=record?.campground;
 if(c){const summary=document.createElement('dl');summary.className='campground-facts';const fields=[['Stay limit',c.stayLimitNights+' nights · '+c.stayLimitPeriod],['Individual tent sites',c.tentSites],['Shelters',c.shelters],['Group tent sites',c.groupSites],['Cooking / fires',fireText[c.fireCode]],['Food lockers',c.foodLockers+' (June 2026)'],['Water',c.fireCode.includes('W')?'Seasonal treated supply':'Confirm and treat water'],['Dock depth',c.dockDepthFt===null?'Not listed':c.dockDepthFt+' ft · normal conditions'],['Onboard generator',c.generatorAllowed===null?'Not listed':c.generatorAllowed?'Listed as allowed':'Not allowed']];for(const [label,value] of fields){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=String(value);summary.append(dt,dd);}box.append(summary);const source=document.createElement('a');source.href='https://www.nps.gov/isro/planyourvisit/greenstone-campground-table.htm';source.target='_blank';source.rel='noopener noreferrer';source.textContent='NPS campground table · 2026';box.append(source);}
 else{const missing=document.createElement('p');missing.textContent='Official campground details unavailable for this reference. Check the NPS campground inventory.';box.append(missing);}
 const caveat=document.createElement('p');caveat.className='campground-info-note';caveat.textContent='Published facilities, not live availability or permission to land. Check current park rules and permits.';box.append(caveat);return box;
}
