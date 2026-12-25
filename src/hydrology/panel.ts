import {contributingArea,runoffVolumeM3} from './catchment';
import {loadDemMosaic} from './load';
import type {DemMosaic} from './mosaic';
import type {Cell} from '../hazards/terrain';
import {tileCellLngLat} from '../hazards/dem';
import {climateNormals,months} from '../climate/normals';
import {sameLocation,scenarioLabel,type Location} from './scenario';
export function mountHydrologyPanel(container:HTMLElement,getPoint:()=>{lat:number;lng:number}){
 const panel=document.createElement('section');
 panel.innerHTML='<h2>Terrain drainage screening</h2><p>Load nine local DEM tiles to trace strictly downhill connections to the selected outlet. Does not resolve depressions, culverts, flats, stream routing or true watershed boundaries.</p><button data-load>Load local terrain mosaic</button><canvas data-grid width="768" height="768" style="width:100%;max-width:350px;image-rendering:pixelated" role="img" aria-label="North-up DEM mosaic and terrain cells contributing to outlet"></canvas><div><label>Outlet row (north to south)<input type="number" data-row min="0" max="767" step="1"></label><label>Outlet column (west to east)<input type="number" data-col min="0" max="767" step="1"></label><button data-run>Trace outlet drainage</button></div><p data-status role="status">No terrain loaded.</p><label>Precipitation source <select data-source><option value="manual">Hypothetical event total</option><option value="normal">Illustrative station-month normal (not event)</option></select></label><div data-station-controls hidden><label>Historical station <select data-station></select></label><label>Historical month <select data-month></select></label><p>Chosen monthly normal applied uniformly to the traced area solely for scenario comparison; no spatial interpolation or peak-flow inference.</p></div><label>Scenario rainfall (mm)<input type="number" data-rain min="0" max="1000" step="0.1" value="100"></label><label>Illustrative fraction of rainfall becoming runoff (0–1)<input type="number" data-coef min="0" max="1" step=".05" value=".3"></label><p data-result role="status"></p><p>Volume sensitivity only, not a peak-flow, flood-depth or flood forecast. This coefficient is a user assumption, not observed soil or land-cover permeability. Missing DEM tiles and local projection approximation reduce reliability. Use official catchment and rainfall-intensity data for engineering.</p>';
 container.append(panel);
 const el=<T extends HTMLElement>(s:string)=>panel.querySelector<T>(s)!;
 const canvas=el<HTMLCanvasElement>('[data-grid]'),ctx=canvas.getContext('2d'),status=el('[data-status]'),result=el('[data-result]');
 const inputs=[el<HTMLInputElement>('[data-row]'),el<HTMLInputElement>('[data-col]')],rain=el<HTMLInputElement>('[data-rain]'),coef=el<HTMLInputElement>('[data-coef]');
 const source=el<HTMLSelectElement>('[data-source]'),station=el<HTMLSelectElement>('[data-station]'),month=el<HTMLSelectElement>('[data-month]');
 climateNormals.forEach((s,i)=>station.add(new Option(s.name,String(i))));months.forEach((x,i)=>month.add(new Option(x,String(i))));
 let m:DemMosaic|undefined,c:Cell|undefined,area:number|undefined,mask:Uint8Array|undefined,controller:AbortController|undefined,loadedPoint:Location|undefined;
 function invalidate(){
  if(!loadedPoint||sameLocation(loadedPoint,getPoint()))return false;
  controller?.abort();controller=undefined;loadedPoint=undefined;m=undefined;c=undefined;area=undefined;mask=undefined;inputs.forEach(x=>x.value='');ctx?.clearRect(0,0,768,768);status.textContent='Map point changed; load local terrain for the new geography.';result.textContent='Trace the outlet before estimating volume.';return true;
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
 function draw(){
  if(!ctx||!m)return;
  const {grid:g}=m,im=ctx.createImageData(g.width,g.height);
  for(let i=0;i<g.elevationM.length;i++){
   const j=i*4,z=g.elevationM[i],v=Math.min(255,Math.round(38+Math.sqrt(Math.max(0,z))*8));
   im.data[j]=mask?.[i]?40:Number.isFinite(z)?v*.7:83;im.data[j+1]=mask?.[i]?145:Number.isFinite(z)?v:83;im.data[j+2]=mask?.[i]?255:Number.isFinite(z)?v*.65:83;im.data[j+3]=255;
  }ctx.putImageData(im,0,0);
  if(c){ctx.strokeStyle='white';ctx.lineWidth=3;ctx.strokeRect(c.col-5,c.row-5,10,10);}
 }
 function volume(){
  if(invalidate())return;
  if(area===undefined){result.textContent='Trace the outlet before estimating volume.';return;}
  if(rain.value===''||coef.value===''||!rain.checkValidity()||!coef.checkValidity()){result.textContent='Enter a valid scenario.';return;}
  const v=runoffVolumeM3(area,Number(rain.value),Number(coef.value));
  const label=scenarioLabel(source.value==='normal'?'normal':'hypothetical',climateNormals[Number(station.value)].name,months[Number(month.value)]);
  result.textContent=`${label}: ${Number(rain.value)} mm × runoff fraction ${Number(coef.value)} → approximately ${v.toLocaleString(undefined,{maximumFractionDigits:0})} m³ over traced cells; no timing or downstream water level.`;
 }
 function run(){
  if(invalidate())return;
  if(!m||inputs.some(x=>x.value===''||!x.checkValidity())){status.textContent='Load terrain and provide valid outlet cell.';return;}
  c={row:Number(inputs[0].value),col:Number(inputs[1].value)};mask=undefined;area=undefined;
  try{const r=contributingArea(m.grid,c);mask=r.mask;area=r.areaM2;
   const p=tileCellLngLat(m.x,m.y,m.z,c.col,c.row);
   status.textContent=`Outlet sample ${p.lat.toFixed(4)}°, ${p.lng.toFixed(4)}°. Strictly descending connected area ${(area/1e6).toFixed(3)} km² (${r.cells} cells). Nominal sampling ${m.grid.cellWidthM.toFixed(0)} m; retrieved ${m.retrievedAt}. Boundary-connected: ${r.boundaryCells}; adjacent missing elevation: ${r.unknownAdjacent?'yes':'none detected'}. Loaded ${m.sources.length}/9 tiles. Unresolved flats/pits and outside-mosaic flow are not represented.`;
  }catch(e){status.textContent=String(e);}draw();volume();
 }
 el('[data-load]').addEventListener('click',async()=>{
  controller?.abort();const r=controller=new AbortController();m=undefined;c=undefined;area=undefined;mask=undefined;ctx?.clearRect(0,0,768,768);status.textContent='Loading at most nine terrain tiles…';volume();
  try{const p=getPoint();loadedPoint={lng:p.lng,lat:p.lat};const current=await loadDemMosaic(p,AbortSignal.any([r.signal,AbortSignal.timeout(40000)]));if(controller!==r||invalidate())return;m=current;c=m.outlet;inputs[0].value=String(c.row);inputs[1].value=String(c.col);draw();
   status.textContent=`Loaded ${m.sources.length}/9 AWS Terrain tiles at z${m.z}; approximately ${m.grid.cellWidthM.toFixed(0)}m sample spacing. ${m.retrievedAt}. Missing: ${m.missing.join(', ')||'none detected'}.`;
  }catch(e){if(controller===r)status.textContent='Terrain unavailable: '+String(e);}
 });
 canvas.addEventListener('click',e=>{if(invalidate()||!m)return;const b=canvas.getBoundingClientRect();inputs[0].value=String(Math.max(0,Math.min(767,Math.floor((e.clientY-b.top)/b.height*768))));inputs[1].value=String(Math.max(0,Math.min(767,Math.floor((e.clientX-b.left)/b.width*768))));run();});
 el('[data-run]').addEventListener('click',run);for(const i of inputs)i.addEventListener('input',()=>{area=undefined;mask=undefined;draw();volume();status.textContent='Outlet changed; rerun analysis.';});
 for(const i of [rain,coef])i.addEventListener('input',volume);return ()=>{window.clearInterval(timer);controller?.abort();panel.remove();};
}
