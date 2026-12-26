import {hydraulicAssumptions,type HydraulicResult} from './diffusive-wave';
import {cropHydraulicGrid} from './hydraulic-crop';
import {mountHydraulicDepthProbe} from './hydraulic-depth-probe';
import {hydraulicDepthPixels,type HydraulicMapGrid,type HydraulicOverlaySink} from './hydraulic-map-overlay';
import {loadDemTile,tileCellLngLat,demProvenanceLabel} from '../hazards/dem';
import {sameProbe} from '../hazards/provenance';
import type {Point} from '../geo';
export function mountHydraulicPanel(container:HTMLElement,getPoint:()=>Point,overlay?:HydraulicOverlaySink){
 const section=document.createElement('section');section.innerHTML=`<h2>Closed rainfall redistribution sandbox</h2><p>${hydraulicAssumptions} This is a numerical experiment on a roughly 1.2 km, 32×32 native DEM sample window, not a validated Palawan hydraulic model.</p><label>Uniform rainfall (mm/hour) <input type="number" min="0" max="300" step="1" value="100" data-rain></label><label>Duration (minutes) <input type="number" min="1" max="120" step="1" value="10" data-duration></label><label>Assumed Manning roughness (s/m⅓) <input type="number" min="0.01" max="0.3" step="0.01" value="0.05" data-roughness></label><label><input type="checkbox" data-accept>Use deliberately dry initial conditions and sealed outer boundaries for this hypothetical experiment.</label><div><button data-run>Run local rain scenario</button><button data-stop disabled>Cancel</button></div><p role="status" data-status>No scenario run.</p><canvas width="32" height="32" data-depth role="img" aria-label="North-up relative water depth scenario on local DEM crop" style="width:100%;max-width:320px;image-rendering:pixelated"></canvas><p data-legend></p><label><input type="checkbox" data-rain-map> Show current modeled rainfall depth on the geographic map</label><p data-rain-map-status role="status"></p><p><a href="https://www.hec.usace.army.mil/confluence/rasdocs/hecras/latest/technical-reference/hydraulic-equations/diffusive-wave-equation" target="_blank" rel="noopener noreferrer">Hydraulic approximation reference (USACE)</a>. This is a small independent model, not HEC-RAS software or qualification.</p>`;
 container.append(section);const get=<T extends HTMLElement>(q:string)=>section.querySelector<T>(q)!;
 const status=get('[data-status]'),legend=get('[data-legend]'),canvas=get<HTMLCanvasElement>('[data-depth]'),stop=get<HTMLButtonElement>('[data-stop]'),ctx=canvas.getContext('2d')!,accept=get<HTMLInputElement>('[data-accept]');
 const inputs=[get<HTMLInputElement>('[data-rain]'),get<HTMLInputElement>('[data-duration]'),get<HTMLInputElement>('[data-roughness]')];
 const probe=mountHydraulicDepthProbe(section,canvas,()=>!changed());
 const showOverlay=get<HTMLInputElement>('[data-rain-map]'),mapStatus=get('[data-rain-map-status]');showOverlay.disabled=!overlay;
 let mapGrid:HydraulicMapGrid|undefined;
 let controller:AbortController|undefined,worker:Worker|undefined,selected:Point|undefined;
 function clearMap(){try{overlay?.clear();mapStatus.textContent='';}catch(e){mapStatus.textContent='Unable to clear rainfall map preview: '+String(e);}}
 function syncMap(){if(changed()||!overlay||!showOverlay.checked||!mapGrid){clearMap();return;}try{overlay.show(mapGrid);const g=mapGrid;mapStatus.textContent=`Map-aligned ${g.complete?'completed':'partial'} rainfall model at ${(g.elapsedS/60).toFixed(2)} of ${(g.durationS/60).toFixed(2)} min. The ${g.width}×${g.height} native solver cells use the panel colors (gray unknown, brown dry, blue relative water depth); outside this crop is unmodeled. No interpolation. Disable other flood screening overlays if they obscure this result. Not observed flood depth.`;}catch(e){mapStatus.textContent='Rainfall map preview unavailable: '+String(e);}}
 showOverlay.addEventListener('change',syncMap);
 const cancel=()=>{controller?.abort();controller=undefined;worker?.terminate();worker=undefined;stop.disabled=true;};
 function clear(message:string){cancel();probe.clear();mapGrid=undefined;clearMap();selected=undefined;ctx.clearRect(0,0,32,32);legend.textContent='';status.textContent=message;}
 const changed=()=>{if(!selected||sameProbe(selected,getPoint()))return false;clear('Map point changed; run a new scenario.');accept.checked=false;return true;};
 const timer=window.setInterval(changed,200);
 for(const field of [...inputs,accept])field.addEventListener('input',()=>clear('Scenario changed; run again.'));
 stop.addEventListener('click',()=>clear('Scenario cancelled; no result retained.'));
 get('[data-run]').addEventListener('click',async()=>{
  clear('Loading local DEM…');if(!accept.checked||inputs.some(x=>x.value===''||!x.checkValidity())){status.textContent='Confirm the dry and sealed-domain assumption and enter valid parameters.';return;}
  const c=controller=new AbortController(),p=getPoint();selected={lng:p.lng,lat:p.lat};stop.disabled=false;
  const [rain,duration,roughness]=inputs.map(x=>Number(x.value));
  try{const t=await loadDemTile(p.lng,p.lat,12,AbortSignal.any([c.signal,AbortSignal.timeout(15000)]));if(controller!==c||changed())return;
   const crop=cropHydraulicGrid(t.grid.elevationM,t.grid.width,t.grid.height,t.grid.cellWidthM,t.grid.cellHeightM,t.centerCell.col,t.centerCell.row);
   const nw=tileCellLngLat(t.x,t.y,t.z,crop.x0,crop.y0),se=tileCellLngLat(t.x,t.y,t.z,crop.x0+31,crop.y0+31);
   worker=new Worker(new URL('./hydraulic.worker.ts',import.meta.url),{type:'module'});const w=worker;status.textContent='Computing bounded rain scenario…';
   w.onmessage=(event:MessageEvent<{result?:HydraulicResult;error?:string}>)=>{if(worker!==w||controller!==c||changed())return;cancel();const r=event.data.result;if(!r){status.textContent='Scenario unavailable: '+event.data.error;return;}
    const image=ctx.createImageData(crop.grid.width,crop.grid.height);image.data.set(hydraulicDepthPixels(r.depthM,crop.grid.width,crop.grid.height,r.maxDepthM));ctx.putImageData(image,0,0);
    mapGrid={x:t.x,y:t.y,z:t.z,x0:crop.x0,y0:crop.y0,width:crop.grid.width,height:crop.grid.height,depthM:r.depthM,maxDepthM:r.maxDepthM,complete:r.complete,elapsedS:r.elapsedS,durationS:duration*60};syncMap();
    probe.setResult({width:crop.grid.width,height:crop.grid.height,depthM:r.depthM,bedM:crop.grid.bedM,elapsedS:r.elapsedS,durationS:duration*60,complete:r.complete,center:(col,row)=>tileCellLngLat(t.x,t.y,t.z,crop.x0+col,crop.y0+row),source:`DEM z${t.z}/${t.x}/${t.y}; ${demProvenanceLabel(t.provenance)}`});
    legend.textContent='Gray = unknown barrier; brown = dry; blue intensity = modeled water depth relative to this scenario maximum. Scale varies by scenario.';
    status.textContent=`${r.complete?'Completed numerical scenario':'Incomplete step budget; partial time only'} ${(r.elapsedS/60).toFixed(1)} min / ${duration} min; max modeled water depth ≈ ${r.maxDepthM.toFixed(2)} m, known wet area ≈ ${Math.round(r.wetAreaM2)} m² (any positive modeled depth), rain volume ≈ ${Math.round(r.rainVolumeM3)} m³, final volume ≈ ${Math.round(r.finalVolumeM3)} m³, mass residual ${r.massResidualM3.toExponential(2)} m³ (numerical balance only), ${r.steps} steps, ${r.unknownCells} unknown barriers. Sample centers NW ${nw.lat.toFixed(4)}, ${nw.lng.toFixed(4)}; SE ${se.lat.toFixed(4)}, ${se.lng.toFixed(4)}. DEM z${t.z}/${t.x}/${t.y}, nominal spacing ≈ ${Math.round(t.grid.cellWidthM)} m; ${demProvenanceLabel(t.provenance)}`;
   };
   w.onerror=()=>{if(worker===w){cancel();status.textContent='Numerical worker unavailable.';}};
   w.postMessage({grid:crop.grid,scenario:{durationS:duration*60,maxStepS:10,roughness,rainMmPerHour:rain,initialDepthM:crop.initialDepthM,maxSteps:10000}});
  }catch(e){if(controller===c){cancel();status.textContent='Scenario unavailable: '+String(e);}}
 });
 return ()=>{window.clearInterval(timer);cancel();probe.clear();mapGrid=undefined;clearMap();section.remove();};
}
