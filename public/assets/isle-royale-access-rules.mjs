// Planning-date screening based on the currently published NPS compendium.
// Does not grant permission, validate permits, or establish operating dates in future years.
export const source='https://www.nps.gov/isro/learn/management/superintendents-compendium.htm';
export function screenIslandDates(arrival,departure){
 const parse=x=>{if(typeof x!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(x))throw Error('Invalid date');const t=Date.parse(x+'T00:00:00Z');if(!Number.isFinite(t)||new Date(t).toISOString().slice(0,10)!==x)throw Error('Invalid date');return t;};
 const a=parse(arrival),b=parse(departure);if(b<a||b-a>366*86400000)throw Error('Invalid trip date range');
 const closed=[];for(let t=a;t<=b;t+=86400000){const d=new Date(t).toISOString().slice(0,10),md=d.slice(5);if(md>='11-01'||md<='04-15')closed.push(d);}
 return {status:closed.length?'published-seasonal-closure':'no-seasonal-conflict-detected',closedDates:closed,source,notice:'Published island closure screening only; recheck the current NPS compendium, permits and park conditions for the intended season.'};
}
