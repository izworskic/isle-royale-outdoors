// Dated operator schedule, not an availability or reservation lookup.
// Source: https://isleroyaleboats.com/schedules.html, checked 2026-12-11.
const north=new Set(['McCargoe Cove','Belle Isle']);
const south=new Set(['Daisy Farm','Chippewa Harbor','Malone Bay']);
const remote=dock=>north.has(dock)||south.has(dock);
export function pickupCheck({service='',dock='',date='',reservation='unknown',boat='',endpointId=null}={}){
 const notes=[];
 if(boat==='Interior canoe')notes.push('Interior canoe selected. Coastal Lake Superior legs are not assessed for canoe suitability.');
 if(!dock)notes.push('Pickup dock not selected.');
 if(reservation!=='reserved')notes.push('Pickup is not confirmed.');
 else notes.push('Reservation marked by you; the planner has not verified the booking.');
 if(service==='voyageur'){
  if(remote(dock)&&reservation!=='reserved')notes.push('Voyageur II may skip remote docks without reservations.');
  const valid=/^2027-\d{2}-\d{2}$/.test(date)&&Number.isFinite(Date.parse(date+'T00:00:00Z'))&&new Date(date+'T00:00:00Z').toISOString().slice(0,10)===date;
  if(!valid)notes.push('Choose a valid 2027 date; check the operator for other years.');
  else if(date<'2027-05-08'||date>'2027-09-23')notes.push('Outside the published 2027 Voyageur II sailing season.');
  else if(north.has(dock)&&date>'2027-09-11')notes.push('No published 2027 Voyageur II pickup at this dock after September 11. Arrange an alternate pickup.');
  else if(remote(dock)){
   const weekday=new Date(date+'T00:00:00Z').getUTCDay(),out=north.has(dock);
   const days=date<='2027-05-23'?(out?[3,6]:[0,4]):date<='2027-09-12'?(out?[1,3,6]:[0,2,4]):date>='2027-09-15'?(out?[3]:[4]):[];
   if(!days.includes(weekday))notes.push('This date does not match the published remote-stop sailing pattern. Confirm an alternate pickup.');
   else notes.push('Date matches the published remote-stop pattern only; this does not establish a reservation or guaranteed stop.');
  }else notes.push('Confirm the exact sailing and direction with the operator.');
 }else notes.push('Voyageur II schedule not evaluated for the selected service. Confirm your operator and time zone.');
 if(dock&&endpointId)notes.push(dock==='McCargoe Cove'&&endpointId==='arrival'?'Draft ends at the modeled McCargoe dock area; the actual pickup landing is unverified.':'The draft endpoint has not been independently matched to the selected pickup dock. Confirm the location and allow for transfer time.');
 else if(dock)notes.push('Add your route before comparing its endpoint with the pickup dock.');
 notes.push('No ferry availability or route safety assessed.');
 return notes;
}
