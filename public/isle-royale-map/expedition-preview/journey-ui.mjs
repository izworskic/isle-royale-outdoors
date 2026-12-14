import {journeyDecision} from './journey-flow.mjs';

// Small DOM adapter: existing planner/editor buttons remain the only mutation path.
export function createJourneyUI({state,focus,boat,announce,markMobileSection,beginGoalPortage,completeGoalCamp}){
 const $=id=>document.getElementById(id);
 const chooser=()=>{ $('places-panel').open=true;if(matchMedia('(max-width:800px)').matches)markMobileSection('mobile-nav-camps');focus($('place-choice'));};
 function act(action){
  switch(action){
   case 'place':{
    const choice=$('place-choice'),s=state();
    if(choice.value&&!$('go-place').disabled&&(!s.started||choice.value!==s.endpointId)){$('go-place').click();return;}
    chooser();
    if(choice.value&&choice.value===s.endpointId)announce('Choose a different stop, or end the current day.');
    return;
   }
   case 'pick':chooser();return;
   case 'boat':boat();return;
   case 'map':if(matchMedia('(max-width:800px)').matches)markMobileSection('mobile-nav-route');focus($('map'));return;
   case 'camps':
    if(!$('find-camps').disabled){$('find-camps').click();focus($('camp-results'));}
    else chooser();
    return;
   case 'end':$('end').click();return;
   case 'next':$('next').click();return;
   case 'confirmPortage':if(!$('confirm-portage-end').disabled)$('confirm-portage-end').click();return;
   case 'goalPortage':beginGoalPortage();return;
   case 'goalCamp':completeGoalCamp();return;
   case 'finish':$('finish').click();return;
   case 'save':$('save-panel').open=true;focus($('save-panel').querySelector('summary'));return;
   case 'days':focus($('trip-days-title'));return;
   case 'portage':$('portage-panel').open=true;focus($('confirm-portage-end').hidden?$('map'):$('confirm-portage-end'));return;
   case 'cancel':$('cancel').click();return;
  }
 }
 function render(){
  const snapshot=state(),decision=journeyDecision(snapshot);
  document.body.dataset.flowStage=String(decision.step);
  $('journey-title').textContent=decision.title;
  $('journey-help').textContent=decision.message;
  for(const [i,id] of ['start','route','camp','review'].entries()){
   const el=$('journey-step-'+id),n=i+1;
   el.dataset.state=n<decision.step?'complete':n===decision.step?'current':'upcoming';
   if(n===decision.step)el.setAttribute('aria-current','step');else el.removeAttribute('aria-current');
  }
  const selected=Boolean($('place-choice').value),primary=$('journey-primary'),secondary=$('journey-secondary');
  primary.textContent=decision.action==='place'&&selected?(snapshot.started?'Add selected stop':'Start at selected place'):decision.primary;
  primary.disabled=!decision.action;
  primary.onclick=()=>act(decision.action);
  secondary.textContent=decision.secondary;
  secondary.disabled=!decision.secondaryAction;
  secondary.onclick=()=>act(decision.secondaryAction);
  // A single mirrored action remains visible above the map on a phone.
  // It delegates to the same editor control; there is no separate mobile state.
  const mobile=$('mobile-guided-action');
  if(mobile){
   mobile.hidden=!snapshot.started||!decision.action;
   mobile.disabled=primary.disabled;
   mobile.textContent=primary.textContent;
   mobile.onclick=()=>act(decision.action);
  }
 }
 return {render};
}
