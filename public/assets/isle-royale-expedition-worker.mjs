import {compileGraph,route} from './isle-royale-expedition-engine.mjs';
import {compileWaterMask,shoreRoute} from './isle-royale-shore-routing.mjs';
let graph=null, mask=null;
self.onmessage=({data:m})=>{
  if(!m||typeof m.id!=='string')return;
  try{
    if(m.type==='load'){graph=null;graph=compileGraph(m.graph);self.postMessage({id:m.id,status:'loaded',revision:graph.revision});}
    else if(m.type==='load-water'){mask=null;mask=compileWaterMask(m.mask);self.postMessage({id:m.id,status:'loaded-water',revision:mask.revision});}
    else if(m.type==='shore-route'){if(!mask)throw Error('Water mask not loaded');if(m.revision!==mask.revision)throw Error('Water mask revision changed');self.postMessage({id:m.id,...shoreRoute(mask,m.from,m.to,m.options)});}
    else if(m.type==='route'){if(!graph)throw Error('Graph not loaded');self.postMessage({id:m.id,...route(graph,m.from,m.to,m.options)});}
    else throw Error('Unknown request');
  }catch(error){self.postMessage({id:m.id,status:'error',message:String(error.message).slice(0,180)});}
};
