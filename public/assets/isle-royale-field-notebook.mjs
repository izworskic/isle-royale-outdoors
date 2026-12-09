import {screenIslandDates} from './isle-royale-access-rules.mjs';
import {tripSummary} from './isle-royale-trip-editor.mjs';
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dayMs=86400000;
function date(value){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value??''))throw Error('Enter a valid expedition date');
 const t=Date.parse(value+'T00:00:00Z');if(!Number.isFinite(t)||new Date(t).toISOString().slice(0,10)!==value)throw Error('Invalid expedition date');return t;
}
function minutes(value){
 if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(value??''))throw Error('Enter a valid local clock time');
 const [h,m]=value.split(':').map(Number);return h*60+m;
}
// All clock values are visitor-entered in one island local time basis. Not a schedule,
// reservation, timezone conversion, or confirmation of a boat serving the selected location.
export function transportPlan(trip,{arrivalDate,departureDate,arrivalTime,departureTime,departureDayStart='08:00',checkInMinutes=60,arrivalSetupMinutes=60}={}){
 const start=date(arrivalDate),end=date(departureDate),arrival=minutes(arrivalTime),departure=minutes(departureTime),morning=minutes(departureDayStart);
 if(end<start||!Number.isInteger(checkInMinutes)||checkInMinutes<0||checkInMinutes>240||!Number.isInteger(arrivalSetupMinutes)||arrivalSetupMinutes<0||arrivalSetupMinutes>240)throw Error('Invalid transport assumptions');
 const rows=tripSummary(trip),expectedDays=(end-start)/dayMs+1,first=rows[0],last=rows.at(-1);
 const availableLast=departure-checkInMinutes-(expectedDays===1?arrival+arrivalSetupMinutes:morning);
 const availableFirst=1440-arrival-arrivalSetupMinutes;
 return {access:screenIslandDates(arrivalDate,departureDate),basis:'visitor-entered island local dates and times; not verified schedules',arrivalDate,departureDate,arrivalTime,departureTime,departureDayStart,checkInMinutes,arrivalSetupMinutes,expectedDays,plannedDays:rows.length,dateMatch:expectedDays===rows.length,arrivalLocation:first?.start?.name??first?.start?.id??null,pickupLocation:last?.end?.name??last?.end?.id??null,firstDayTravelMinutes:first?Math.ceil(first.hours*60):null,firstDayClockMinutesRemaining:Math.max(0,expectedDays===1?availableLast:availableFirst),departureDayTravelMinutes:last?Math.ceil(last.hours*60):null,departureDayWindowMinutes:Math.max(0,availableLast),departureSlackMinutes:expectedDays===rows.length&&last?availableLast-Math.ceil(last.hours*60):null,notice:'Clock-only estimate. Does not account for daylight, weather, breaks, ferry availability or operator time-zone conventions. Confirm pickup location and check-in directly.'};
}
export function fieldNotebook(trip,revision,transport=null){
 const rows=tripSummary(trip),legs=trip.days.flatMap(d=>d.legs),points=legs.flatMap(l=>l.geometry);
 const bounds=points.reduce((v,p)=>[Math.min(v[0],p[0]),Math.min(v[1],p[1]),Math.max(v[2],p[0]),Math.max(v[3],p[1])],[Infinity,Infinity,-Infinity,-Infinity]);
 const cos=Math.cos((bounds[0]+bounds[2])*Math.PI/360),span=Math.max((bounds[3]-bounds[1])*cos,bounds[2]-bounds[0],.0001);
 const project=p=>[20+(p[1]-bounds[1])*cos/span*460,480-(p[0]-bounds[0])/span*460].map(v=>v.toFixed(2)).join(',');
 const colors=['#176c93','#28704f','#8055a1','#a36b2f'];
 const sketch=points.length?'<svg viewBox="0 0 500 500" role="img" aria-label="Route-only overview, not a navigational map">'+trip.days.map((d,i)=>d.legs.map(l=>'<polyline fill="none" stroke="'+colors[i%colors.length]+'" stroke-width="3" '+(l.mode==='portage'?'stroke-dasharray="5 4" ':'')+'points="'+l.geometry.map(project).join(' ')+'"/>').join('')).join('')+'</svg>':'';
 const body=rows.map((r,i)=>'<section><h2>Day '+r.day+'</h2><p>'+esc(r.start.name??r.start.id)+' → '+esc(r.end.name??r.end.id)+'</p><p>'+r.paddle.toFixed(2)+' mi paddle · '+r.portage.toFixed(2)+' mi carry · '+r.walking.toFixed(2)+' mi walked · '+Math.round(r.hours*60)+' min movement and handling</p><ol>'+trip.days[i].legs.map(l=>{const source=l.evidenceId?' · Source evidence ID: '+esc(l.evidenceId):' · Source evidence reference unavailable';const gaps=trip.planning&&l.mode==='portage'?(Array.isArray(l.accessGapsMeters)&&l.accessGapsMeters.length===2&&l.accessGapsMeters.every(v=>Number.isFinite(v)&&v>=0)?' · Omitted approach gaps (not drawn or included in mapped mileage): entry '+l.accessGapsMeters[0].toFixed(1)+' m + exit '+l.accessGapsMeters[1].toFixed(1)+' m ('+(l.accessGapsMeters[0]+l.accessGapsMeters[1]).toFixed(1)+' m total)':' · APPROACH GAP DATA UNAVAILABLE; this carry is not a complete route'):'';return '<li>'+esc(l.mode)+' · '+l.miles.toFixed(2)+' mi'+(l.officialPortageId?' · '+esc(l.officialPortageId):'')+source+gaps+'</li>';}).join('')+'</ol></section>').join('');
 const travel=transport?'<section><h2>Transportation assumptions</h2><p>Arrival '+esc(transport.arrivalDate)+' '+esc(transport.arrivalTime)+' · Departure '+esc(transport.departureDate)+' '+esc(transport.departureTime)+'</p><p>Pickup: '+esc(transport.pickupLocation)+' · Departure-day clock margin: '+esc(transport.departureSlackMinutes??'not evaluated')+' min</p><p>'+esc(transport.notice)+'</p><p>'+esc(transport.access?.status==='published-seasonal-closure'?'Trip overlaps published island seasonal closure.':transport.access?.notice??'')+'</p></section>':'';
 const planningNotice=trip.planning?'<p><strong>Approximate planning geography.</strong> Portage approach gaps are omitted from the drawn trace and mapped mileage. Review each carry disclosure below; do not interpret the sketch as a continuous navigable route.</p>':'';
 return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Isle Royale expedition field notebook</title><style>body{max-width:760px;margin:24px auto;padding:0 16px;font:16px/1.5 system-ui;color:#263b31}h1,h2{font-family:Georgia,serif}section{border-top:1px solid #adb9af;padding:12px 0;break-inside:avoid}svg{max-width:100%;max-height:440px;background:#f4f1e7}small{overflow-wrap:anywhere}@media print{body{margin:0}section{break-inside:avoid}}</style><body><h1>Isle Royale expedition field notebook</h1><p>Planning snapshot · '+(trip.finished?'Completed draft':'Unfinished draft')+'</p><p><strong>Not a navigation chart.</strong> Route-only sketch; carry a reliable map, confirm permits, landings, weather and ferry arrangements before departure. No live conditions are included.</p>'+planningNotice+'<small>Geographic revision: '+esc(revision)+'</small>'+sketch+body+travel+'</body></html>';
}
