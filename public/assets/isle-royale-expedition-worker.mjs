import {compileGraph,route} from './isle-royale-expedition-engine.mjs';
import {compileWaterMask,shoreRoute} from './isle-royale-shore-routing.mjs';
import {compilePaddleNetwork,paddleBetween,crossPortage,expeditionRoute,reachableCamps,seedFixedRoutes} from './isle-royale-paddle-network.mjs';
import {requestDayEdit,applyDayEdit,requestViaEdit,applyViaEdit} from './isle-royale-trip-editor.mjs';
import {rebuildCandidateTrip} from './isle-royale-sketch-edit.mjs';
import {restoreTrip} from './isle-royale-trip-persistence.mjs';
import {compareExpeditionRoutes} from './isle-royale-expedition-decisions.mjs';
let graph=null, mask=null, network=null;
self.onmessage=({data:m})=>{
  if(!m||typeof m.id!=='string')return;
  try{
    if(m.type==='load'){graph=null;graph=compileGraph(m.graph);self.postMessage({id:m.id,status:'loaded',revision:graph.revision});}
    else if(m.type==='load-water'){mask=null;mask=compileWaterMask(m.mask);self.postMessage({id:m.id,status:'loaded-water',revision:mask.revision});}
    else if(m.type==='shore-route'){if(!mask)throw Error('Water mask not loaded');if(m.revision!==mask.revision)throw Error('Water mask revision changed');self.postMessage({id:m.id,...shoreRoute(mask,m.from,m.to,m.options)});}
    else if(m.type==='load-network'){network=null;network=compilePaddleNetwork(m.bundle,m.official,{rehearsal:m.rehearsal===true,planning:m.planning===true,sketch:m.sketch===true});let precomputed=null;if(m.precomputed)precomputed=seedFixedRoutes(network,m.precomputed);self.postMessage({id:m.id,status:'loaded-network',revision:network.revision,precomputed});}
    else if(m.type==='paddle-between'||m.type==='cross-portage'||m.type==='expedition-route'){if(!network||m.revision!==network.revision)throw Error('Paddle network unavailable or changed');const result=m.type==='paddle-between'?paddleBetween(network,m.from,m.to,m.options):m.type==='expedition-route'?expeditionRoute(network,m.from,m.to,m.options):crossPortage(network,m.from,m.portageId,m.options);self.postMessage({id:m.id,...result});}
    else if(m.type==='compare-routes'){if(!network||m.revision!==network.revision)throw Error('Paddle network unavailable or changed');self.postMessage({id:m.id,...compareExpeditionRoutes(network,m.from,m.to,m.options)});}
    else if(m.type==='reachable-camps'){if(!network||m.revision!==network.revision)throw Error('Paddle network unavailable or changed');self.postMessage({id:m.id,...reachableCamps(network,m.from,m.options)});}
    else if(m.type==='rebuild-candidate-trip'){if(!network||m.revision!==network.revision)throw Error('Paddle network unavailable or changed');const trip=rebuildCandidateTrip(network,m.document,m.options);self.postMessage({id:m.id,status:'ok',revision:network.revision,tripRevision:m.tripRevision,trip});}
    else if(m.type==='restore-trip'){if(!network||m.revision!==network.revision)throw Error('Paddle network unavailable or changed');self.postMessage({id:m.id,...restoreTrip(network,m.document)});}
    else if(m.type==='edit-via'){
      if(!network||m.revision!==network.revision)throw Error('Paddle network unavailable or changed');
      const q=requestViaEdit(m.trip,m.dayIndex,m.index,m.kind,m.replacement);
      const stops=q.kind==='remove'?[q.before,q.after]:[q.before,q.replacement,q.after];
      const results=stops.slice(1).map((to,i)=>{
        const shore=network.sketch&&q.preferences[i]==='shoreline';
        const result=paddleBetween(network,stops[i],to,shore?{...m.waterOptions,shoreWeight:1.5}:m.waterOptions);
        if(shore)for(const leg of result.legs)leg.preference='shoreline';
        return result;
      });
      self.postMessage({id:m.id,...applyViaEdit(m.trip,q,results),revision:network.revision,tripRevision:m.trip.revision});
    }
    else if(m.type==='edit-day-waypoint'){
      if(!network||m.revision!==network.revision)throw Error('Paddle network unavailable or changed');
      const q=requestDayEdit(m.trip,m.dayIndex,m.waypointIndex,m.replacement);
      const a=paddleBetween(network,q.before,q.replacement,m.waterOptions);
      const b=a.status==='ok'?paddleBetween(network,q.replacement,q.after,m.waterOptions):a;
      self.postMessage({id:m.id,...applyDayEdit(m.trip,q,a,b),revision:network.revision,tripRevision:m.trip.revision});
    }
    else if(m.type==='route'){if(!graph)throw Error('Graph not loaded');self.postMessage({id:m.id,...route(graph,m.from,m.to,m.options)});}
    else throw Error('Unknown request');
  }catch(error){self.postMessage({id:m.id,status:'error',message:String(error.message).slice(0,180)});}
};
