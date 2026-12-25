import {contributingArea,runoffVolumeM3} from './catchment';
import {loadDemMosaic} from './load';
import type {DemMosaic} from './mosaic';
import {connectedFlood,type Cell} from '../hazards/terrain';
import {validateCoastalSeed,coastalSummary} from './coastal-scenario';
import {tileCellLngLat} from '../hazards/dem';
import {climateNormals,months} from '../climate/normals';
import {sameLocation,scenarioLabel,type Location} from './scenario';
export function mountHydrologyPanel(container:HTMLElement,getPoint:()=>{lat:number;lng:number}){
 const panel=document.createElement('section');
 panel.innerHTML='<h2>Regional terrain screening</h2><p>Load nine local DEM tiles once to screen downhill drainage or static coastal connectivity. These are distinct models; neither predicts dynamic flooding.</p><label>Analysis mode <select data-mode><option value="drainage">Downhill drainage and runoff sensitivity</option><option value="coastal">Static coastal connectivity at water level</option></select></label><button data-load>Load local terrain mosaic</button><canvas data-grid width="768" height="768" style="width:100%;max-width:350px;image-rendering:pixelated" role="img" aria-label="North-up DEM mosaic and terrain cells contributing to outlet"></canvas><div><label><span data-cell-row>Outlet row (north to south)</span><input type="number" data-row min="0" max="767" step="1"></label><label><span data-cell-col>Outlet column (west to east)</span><input type="number" data-col min="0" max="767" step="1"></label><button data-run>Run selected analysis</button></div><div data-coastal hidden><label>Water level above DEM datum (m) <input type="number" data-level min="-5" max="50" step=".5" value="5"></label><label><input type="checkbox" data-confirm> I interpret for this hypothetical scenario the selected cell is a real connected water source at the scenario reference level.</label><p>Blue: connected (includes existing water); yellow: low terrain not reached; gray: missing DEM; white: seed. Does not include tides, rainfall-runoff, levees, drainage pipes, flow timing, flood depth or routes beyond the mosaic.</p></div><p data-status role="status">No terrain loaded.</p><div data-drainage><label>Precipitation source <select data-source><option value="manual">Hypothetical event total</option><option value="normal">Illustrative station-month normal (not event)</option></select></label><div data-station-controls hidden><label>Historical station <select data-station></select></label><label>Historical month <select data-month></select></label><p>Chosen monthly normal applied uniformly to the traced area solely for scenario comparison; no spatial interpolation or peak-flow inference.</p></div><label>Scenario rainfall (mm)<input type="number" data-rain min="0" max="1000" step="0.1" value="100"></label><label>Illustrative fraction of rainfall becoming runoff (0–1)<input type="number" data-coef min="0" max="1" step=".05" value=".3"></label><p data-result role="status"></p><p>Volume sensitivity only, not a peak-flow, flood-depth or flood forecast. This coefficient is a user assumption, not observed soil or land-cover permeability. Missing DEM tiles and local projection approximation reduce reliability. Use official catchment and rainfall-intensity data for engineering.</p></div>';
 container.append(panel);
 const el=<T extends HTMLElement>(s:string)=>panel.querySelector<T>(s)!;
 const canvas=el<HTMLCanvasElement>('[data-grid]'),ctx=canvas.getContext('2d'),status=el('[data-status]'),result=el('[data-result]');
 const inputs=[el<HTMLInputElement>('[data-row]'),el<HTMLInputElement>('[data-col]')],rain=el<HTMLInputElement>('[data-rain]'),coef=el<HTMLInputElement>('[data-coef]');
 const mode=el<HTMLSelectElement>('[data-mode]'),waterLevel=el<HTMLInputElement>('[data-level]'),confirmed=el<HTMLInputElement>('[data-confirm]');
 const source=el<HTMLSelectElement>('[data-source]'),station=el<HTMLSelectElement>('[data-station]'),month=el<HTMLSelectElement>('[data-month]');
 climateNormals.forEach((s,i)=>station.add(new Option(s.name,String(i))));months.forEach((x,i)=>month.add(new Option(x,String(i))));
 let m:DemMosaic|undefined,c:Cell|undefined,area:number|undefined,mask:Uint8Array|undefined,flood:Uint8Array|undefined,controller:AbortController|undefined,loadedPoint:Location|undefined;
 function invalidate(){
  if(!loadedPoint||sameLocation(loadedPoint,getPoint()))return false;
  controller?.abort();controller=undefined;loadedPoint=undefined;m=undefined;c=undefined;area=undefined;mask=undefined;flood=undefined;confirmed.checked=false;inputs.forEach(x=>x.value='');ctx?.clearRect(0,0,768,768);status.textContent='Map point changed; load local terrain for the new geography.';result.textContent='';return true;
 }
 const timer=window.setInterval(invalidate,200);
 let manualRain=rain.value;
 function syncScenario(){
  if(!rain.readOnly)manualRain=rain.value;
  const normal=source.value==='normal';el('[data-station-controls]').hidden=!normal;rain.readOnly=normal;
  if(normal)rain.value=String(climateNormals[Number(station.value)].rainMm[Number(month.value)]);else rain.value=manualRain;
  volume();
 }
 source.addEventListener('change',syncScenario);station.addEventListener('change',syncScenario);month.addEventListener('change',syncScenario);
 function resetAnalysis(){
  area=undefined;mask=undefined;flood=undefined;confirmed.checked=false;draw();result.textContent='';status.textContent='Scenario changed; rerun selected analysis.';
 }
 function describeSeed(){
  if(mode.value!=='coastal'||!m||!c)return;
  const p=tileCellLngLat(m.x,m.y,m.z,c.col,c.row),z=m.grid.elevationM[c.row*m.grid.width+c.col];
  status.textContent=`Water seed sample ${p.lat.toFixed(4)}°, ${p.lng.toFixed(4)}°, DEM elevation ${Number.isFinite(z)?'≈ '+Math.round(z)+' m':'unknown'}. Confirm actual water source before running.`;
 }
 function switchMode(){
  const coastal=mode.value==='coastal';el('[data-coastal]').hidden=!coastal;el('[data-drainage]').hidden=coastal;
  el('[data-cell-row]').textContent=(coastal?'Water seed':'Outlet')+' row (north to south)';el('[data-cell-col]').textContent=(coastal?'Water seed':'Outlet')+' column (west to east)';
  resetAnalysis();describeSeed();
 }
 mode.addEventListener('change',switchMode);waterLevel.addEventListener('input',resetAnalysis);
 confirmed.addEventListener('change',()=>{if(!confirmed.checked){flood=undefined;draw();status.textContent='Water seed confirmation withdrawn; analysis cleared.';}});
 function draw(){
  if(!ctx||!m)return;
  const {grid:g}=m,im=ctx.createImageData(g.width,g.height);
  for(let i=0;i<g.elevationM.length;i++){
   const j=i*4,z=g.elevationM[i],v=Math.min(255,Math.round(38+Math.sqrt(Math.max(0,z))*8));
   const cls=flood?.[i],terrain=Number.isFinite(z);
   const color=cls===1?[37,138,240]:cls===2?[245,190,50]:cls===3?[85,85,85]:mask?.[i]?[40,145,255]:terrain?[v*.7,v,v*.65]:[83,83,83];
   im.data[j]=color[0];im.data[j+1]=color[1];im.data[j+2]=color[2];im.data[j+3]=255;
  }ctx.putImageData(im,0,0);
  if(c){ctx.strokeStyle='white';ctx.lineWidth=3;ctx.strokeRect(c.col-5,c.row-5,10,10);}
 }
 function volume(){
  if(invalidate()||mode.value!=='drainage')return;
  if(area===undefined){result.textContent='Trace the outlet before estimating volume.';return;}
  if(rain.value===''||coef.value===''||!rain.checkValidity()||!coef.checkValidity()){result.textContent='Enter a valid scenario.';return;}
  const v=runoffVolumeM3(area,Number(rain.value),Number(coef.value));
  const label=scenarioLabel(source.value==='normal'?'normal':'hypothetical',climateNormals[Number(station.value)].name,months[Number(month.value)]);
  result.textContent=`${label}: ${Number(rain.value)} mm × runoff fraction ${Number(coef.value)} → approximately ${v.toLocaleString(undefined,{maximumFractionDigits:0})} m³ over traced cells; no timing or downstream water level.`;
 }
 function run(){
  if(invalidate())return;
  if(!m||inputs.some(x=>x.value===''||!x.checkValidity())){status.textContent='Load terrain and provide valid outlet cell.';return;}
  c={row:Number(inputs[0].value),col:Number(inputs[1].value)};mask=undefined;area=undefined;flood=undefined;
  if(mode.value==='coastal'){
   try{if(waterLevel.value===''||!waterLevel.checkValidity())throw Error('Enter a valid water level.');const level=Number(waterLevel.value);validateCoastalSeed(m.grid,c,confirmed.checked,level);const r=connectedFlood(m.grid,level,[c]);flood=r.status;const p=tileCellLngLat(m.x,m.y,m.z,c.col,c.row);status.textContent=`Seed sample ${p.lat.toFixed(4)}°, ${p.lng.toFixed(4)}°; static level ${level} m above DEM datum. ${coastalSummary(r)} Loaded ${m.sources.length}/9 tiles; nominal sampling ${m.grid.cellWidthM.toFixed(0)} m; retrieved ${m.retrievedAt}. Outside-mosaic connectivity and unknown terrain cannot be inferred.`;
   }catch(e){status.textContent=String(e);}draw();result.textContent='';return;
  }
  try{const r=contributingArea(m.grid,c);mask=r.mask;area=r.areaM2;
   const p=tileCellLngLat(m.x,m.y,m.z,c.col,c.row);
   status.textContent=`Outlet sample ${p.lat.toFixed(4)}°, ${p.lng.toFixed(4)}°. Strictly descending connected area ${(area/1e6).toFixed(3)} km² (${r.cells} cells). Nominal sampling ${m.grid.cellWidthM.toFixed(0)} m; retrieved ${m.retrievedAt}. Boundary-connected: ${r.boundaryCells}; adjacent missing elevation: ${r.unknownAdjacent?'yes':'none detected'}. Loaded ${m.sources.length}/9 tiles. Unresolved flats/pits and outside-mosaic flow are not represented.`;
  }catch(e){status.textContent=String(e);}draw();volume();
 }
 el('[data-load]').addEventListener('click',async()=>{
  controller?.abort();const r=controller=new AbortController(),p=getPoint();loadedPoint={lng:p.lng,lat:p.lat};m=undefined;c=undefined;area=undefined;mask=undefined;flood=undefined;confirmed.checked=false;ctx?.clearRect(0,0,768,768);status.textContent='Loading at most nine terrain tiles…';volume();
  try{const current=await loadDemMosaic(p,AbortSignal.any([r.signal,AbortSignal.timeout(40000)]));if(controller!==r||invalidate())return;m=current;c=m.outlet;inputs[0].value=String(c.row);inputs[1].value=String(c.col);draw();
   status.textContent=`Loaded ${m.sources.length}/9 AWS Terrain tiles at z${m.z}; approximately ${m.grid.cellWidthM.toFixed(0)}m sample spacing. ${m.retrievedAt}. Missing: ${m.missing.join(', ')||'none detected'}.`;if(mode.value==='coastal')describeSeed();
  }catch(e){if(controller===r)status.textContent='Terrain unavailable: '+String(e);}
 });
 canvas.addEventListener('click',e=>{if(invalidate()||!m)return;const b=canvas.getBoundingClientRect();inputs[0].value=String(Math.max(0,Math.min(767,Math.floor((e.clientY-b.top)/b.height*768))));inputs[1].value=String(Math.max(0,Math.min(767,Math.floor((e.clientX-b.left)/b.width*768))));if(mode.value==='coastal'){c={row:Number(inputs[0].value),col:Number(inputs[1].value)};resetAnalysis();describeSeed();}else run();});
 el('[data-run]').addEventListener('click',run);for(const i of inputs)i.addEventListener('input',()=>{resetAnalysis();if(m&&inputs.every(x=>x.value!==''&&x.checkValidity())){c={row:Number(inputs[0].value),col:Number(inputs[1].value)};draw();}else{c=undefined;draw();}if(mode.value==='drainage')volume();else describeSeed();});
 for(const i of [rain,coef])i.addEventListener('input',volume);return ()=>{window.clearInterval(timer);controller?.abort();panel.remove();};
}
