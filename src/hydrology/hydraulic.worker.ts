import {runHydraulicScenario,type HydraulicGrid,type HydraulicScenario} from './diffusive-wave';
self.addEventListener('message',(event:MessageEvent<{grid:HydraulicGrid;scenario:HydraulicScenario}>)=>{
 try{const result=runHydraulicScenario(event.data.grid,event.data.scenario);self.postMessage({result});}
 catch(e){self.postMessage({error:String(e)});}
});
