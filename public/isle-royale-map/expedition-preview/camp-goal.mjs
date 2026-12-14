// UI-only campsite intent. A suggested chain never connects portages for the user.
const waterId=point=>point?.waterBodyId??point?.waterId??null;

/**
 * Return only the *next explicit human action* for a campsite chosen from a
 * reachable-camp comparison. A portage requires a separate entrance selection
 * and opposite-end confirmation through the existing editor.
 */
export function nextCampGoal({goal,current,places,ports}={}){
 if(!goal||!current||!places||!ports)return null;
 const destination=places.get(goal.id);
 if(!destination)return null;
 const name=destination.name??goal.name??'selected campground';
 const here=waterId(current),there=waterId(destination);
 if(!here||!there)return null;
 if(here===there)return {kind:current.id===destination.id?'at-camp':'camp',name,goalId:goal.id};
 for(const id of goal.carries??[]){
  const port=ports.get(id);
  if(!port)continue;
  const first=[port.entry,port.exit].find(end=>waterId(end)===here);
  const second=first&&(port.entry.id===first.id?port.exit:port.entry);
  if(!first||!second||waterId(second)===here)continue;
  return {kind:'portage',name,goalId:goal.id,portId:id,number:port.number,from:first,to:second};
 }
 return {kind:'unconnected',name,goalId:goal.id};
}
