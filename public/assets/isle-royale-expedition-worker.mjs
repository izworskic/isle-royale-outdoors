import {compileGraph,route} from './isle-royale-expedition-engine.mjs';
let graph=null;
self.onmessage=({data:m})=>{
  if(!m||typeof m.id!=='string')return;
  try{
    if(m.type==='load'){graph=null;graph=compileGraph(m.graph);self.postMessage({id:m.id,status:'loaded',revision:graph.revision});}
    else if(m.type==='route'){if(!graph)throw Error('Graph not loaded');self.postMessage({id:m.id,...route(graph,m.from,m.to,m.options)});}
    else throw Error('Unknown request');
  }catch(error){self.postMessage({id:m.id,status:'error',message:String(error.message).slice(0,180)});}
};
