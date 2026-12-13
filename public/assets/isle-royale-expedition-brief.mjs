export function overnightStatusLabel(rows){
 const designated=rows.filter(row=>row.overnightVerified===true).length;
 const candidate=rows.filter(row=>row.overnightCandidate===true&&row.overnightVerified!==true).length;
 if(!designated&&!candidate)return 'Not selected';
 return [
  designated?designated+' NPS-designated':'',
  candidate?candidate+' candidate · unverified':''
 ].filter(Boolean).join(' · ');
}

// The only effort assumptions are the paddler's existing pace settings.
// Calculate in hours. Round once when displaying, never to rank days.
export function dayEffort(rows,prefs){
 const days=rows.map(row=>{
  const paddle=row.paddle/prefs.paddle,walk=row.walking/prefs.walk;
  const handling=Math.max(0,row.hours-paddle-walk);
  return {day:row.day,rest:row.restDay,paddle,walk,handling,hours:row.hours,end:row.end};
 });
 const longest=days.reduce((best,d)=>d.hours>(best?.hours??0)?d:best,null);
 return {days,longest};
}

export function renderDayEffort(root,rows,prefs,{duration,placeName,selected,focusDay}){
 const {days,longest}=dayEffort(rows,prefs);
 root.hidden=!longest;
 root.replaceChildren();
 if(!longest)return;
 const make=(tag,cls,text)=>{
  const node=document.createElement(tag);
  node.className=cls;
  if(text!==undefined)node.textContent=text;
  return node;
 };
 const focus=days[selected]??longest;
 const title=make('h3','effort-title',days.length===1?'Day 1 effort':'Effort by day');
 const highlight=make('span','effort-longest',days.length===1?duration(longest.hours):'Longest · Day '+longest.day+' · '+duration(longest.hours));
 title.append(highlight);
 const legend=make('div','effort-key');
 for(const [mode,name] of [['paddle','Paddle'],['walk','Walk'],['handling','Handling']]){
  const entry=make('span','effort-'+mode,name+' '+duration(focus[mode]));
  legend.append(entry);
 }
 const list=make('div','effort-list');
 for(const d of days){
  const button=make('button','effort-day');
  button.type='button';
  button.setAttribute('aria-pressed',String(d===focus));
  const label='Day '+d.day+' · '+placeName(d.end);
  const time=d.rest?'Rest':d.hours>0?duration(d.hours):'Open';
  button.setAttribute('aria-label',label+' '+time+'. Paddle '+duration(d.paddle)+', walk '+duration(d.walk)+', handling '+duration(d.handling)+'. Show on map.');
  const bar=make('span','effort-track');
  bar.setAttribute('aria-hidden','true');
  for(const mode of ['paddle','walk','handling']){
   const segment=make('span','effort-'+mode);
   segment.style.width=(100*d[mode]/longest.hours)+'%';
   bar.append(segment);
  }
  button.append(make('span','effort-destination',label),bar,make('strong','effort-time',' '+time));
  button.onclick=()=>focusDay(d.day-1);
  list.append(button);
 }
 const note=make('p','effort-note','Day '+focus.day+' estimates include return walks and handling. Breaks and weather are extra.');
 root.append(title,list,legend,note);
}
