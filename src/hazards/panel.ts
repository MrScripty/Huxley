import {connectedFlood,slopeAspect,sunlightFactor,type Cell} from './terrain';
import {demProvenanceLabel,loadDemTile,tileCellLngLat,type DemTile} from './dem';
import {solarPosition,type Point} from '../geo';
import {sameProbe} from './provenance';
import type {FloodOverlaySink} from './map-overlay';
import {seedAssumption,assumptionMatches,type SeedAssumption} from './seed-assumption';
/** Mount a self-contained local analysis panel. Deliberately uses an explicit user-selected coast seed;
 * never derives distant coastline or flood reach solely from elevation. */
export function mountHazardsPanel(container:HTMLElement,getPoint:()=>Point,getTime:()=>Date,overlay?:FloodOverlaySink){
 const panel=document.createElement('section');
 panel.innerHTML=`<h2>Terrain analysis</h2>
 <p>Load a bounded elevation tile about the selected point. Select a sample cell to represent a water source for this scenario. Huxley does not independently verify water presence or datum.</p>
 <button type="button" data-analyze>Load local terrain</button>
 <label>Water level above DEM datum (m) <input data-level type="number" value="5" min="-5" max="50" step="0.5"></label>
 <canvas data-terrain width="256" height="256" style="width:100%;max-width:320px;image-rendering:pixelated" tabindex="0" role="img" aria-label="North-up terrain analysis grid: select scenario water seed"></canvas>
 <div><label>Seed column (west to east) <input data-seed-col type="number" min="0" max="255" step="1"></label><label>Seed row (north to south) <input data-seed-row type="number" min="0" max="255" step="1"></label><button type="button" data-seed-set>Set water seed from grid coordinates</button></div><div><button type="button" data-reset>Clear water seed</button> <button type="button" data-run>Screen coastal connectivity</button><button type="button" data-sun>Update solar analysis</button></div>
 <label><input type="checkbox" data-confirm-seed> I interpret this selected cell as a water source for this hypothetical screening scenario.</label>
 <label><input type="checkbox" data-overlay checked> Show current flood screening on the geographic map</label><p data-map role="status"></p><p data-info role="status">No tile loaded.</p><p data-solar role="status"></p>
 <p>Blue: seed-connected at threshold. Yellow: below threshold but not reached. Gray: missing. Elevation colors are illustrative. Screening excludes flow, rainfall, tides, levees, bathymetry and adjacent tiles; it includes seeded water already present. Not a flood forecast or a safety/property decision tool.</p>
 <div class="callout"><strong>External modeled hazard reference — not integrated</strong><p>Visit <a href="https://noah.up.edu.ph/downloads/" target="_blank" rel="noopener noreferrer">UP NOAH hazard-map downloads</a> or the <a href="https://huggingface.co/datasets/bettergovph/project-noah-hazard-maps/blob/main/Flood/5yr/Palawan.zip" target="_blank" rel="noopener noreferrer">BetterGov.PH Palawan 5-year rainfall-return archive listing</a> (105 MB). Published <a href="https://huggingface.co/datasets/bettergovph/project-noah-hazard-maps/blob/main/Flood/metadata_flood.txt" target="_blank" rel="noopener noreferrer">NOAH flood metadata</a> states WGS84 and ODbL share-alike, and describes low, medium and high hazard classes affected by both depth and flow velocity. Its description is for the 100-year map; exact 5-year class rules, Palawan geometry, coverage and map/model year have not been independently verified by Huxley. This link neither supplies local map results nor validates Huxley's numerical or screening models.</p></div>`;
 container.append(panel);
 function get<T extends HTMLElement>(s:string){return panel.querySelector<T>(s)!;}
 const canvas=get<HTMLCanvasElement>('[data-terrain]'),ctx=canvas.getContext('2d')!;
 const info=get('[data-info]'),solar=get('[data-solar]'),level=get<HTMLInputElement>('[data-level]');
 const seedCol=get<HTMLInputElement>('[data-seed-col]'),seedRow=get<HTMLInputElement>('[data-seed-row]');
 let tile:DemTile|undefined, seed:Cell|undefined, status:Uint8Array|undefined,controller:AbortController|undefined, loadedProbe:Point|undefined;
 const mapStatus=get('[data-map]'),showOverlay=get<HTMLInputElement>('[data-overlay]'),confirmSeed=get<HTMLInputElement>('[data-confirm-seed]');
 let assumption:SeedAssumption|undefined;
 function resetAssumption(){assumption=undefined;confirmSeed.checked=false;status=undefined;}
 showOverlay.disabled=!overlay;
 function clearMap(){try{overlay?.clear();mapStatus.textContent='';}catch(e){mapStatus.textContent='Unable to clear map preview: '+String(e);}}
 function syncMap(){
  if(!overlay||!showOverlay.checked||!tile||!seed||!status||!assumption){clearMap();return;}
  try{overlay.show(tile,status,seed,Number(level.value));mapStatus.textContent='Map-aligned static tile screening. Blue: connected; yellow: unreached low terrain; gray: unknown; pink: seed. Transparent area is not classified as flooded (or outside the tile).';}
  catch(e){mapStatus.textContent='Map preview unavailable: '+String(e);}
 }
 showOverlay.addEventListener('change',syncMap);
 const refresh=()=>{if(!loadedProbe||sameProbe(loadedProbe,getPoint()))return false;controller?.abort();controller=undefined;loadedProbe=undefined;clearMap();tile=undefined;seed=undefined;resetAssumption();seedCol.value=seedRow.value='';ctx?.clearRect(0,0,256,256);info.textContent='Selected map point changed; reload local terrain.';solar.textContent='';return true;};
 // An explicit point change notification invalidates the selection; synchronous guards also protect analysis actions.
 const timer=window.setInterval(refresh,200);
 function draw(){
  syncMap();
  if(!tile||!ctx)return;const g=tile.grid,image=ctx.createImageData(g.width,g.height);
  for(let i=0;i<g.elevationM.length;i++){
   const z=g.elevationM[i],v=Math.max(0,Math.min(255,Math.round(42+Math.sqrt(Math.max(0,z))*9)));
   const s=status?.[i],color=!Number.isFinite(z)?[85,85,85]:s===1?[37,138,240]:s===2?[245,190,50]:[Math.round(v*.68),v,Math.round(v*.64)];
   const j=i*4;image.data.set([...color,255],j);
  }
  ctx.putImageData(image,0,0);
  ctx.fillStyle='#fff';ctx.fillRect(tile.centerCell.col-2,tile.centerCell.row-2,5,5);
  if(seed){ctx.strokeStyle='#ff4966';ctx.lineWidth=2;ctx.strokeRect(seed.col-3,seed.row-3,7,7);}
 }
 function updateSolar(){
  if(refresh())return;
  if(!tile){solar.textContent='Load local terrain before analysis.';return;}
  const when=getTime();if(!Number.isFinite(when.getTime())){solar.textContent='Invalid date/time.';return;}
  const c=tile.centerCell,g=tile.grid,point=tileCellLngLat(tile.x,tile.y,tile.z,c.col,c.row),sun=solarPosition(when,point),slope=slopeAspect(g,c);
  const horizon=1000;const metric=sunlightFactor(g,c,sun,horizon);
  solar.textContent=(slope?`Slope ${slope.slopeDeg.toFixed(1)}°, downhill aspect ${slope.aspectDeg===null?'flat':slope.aspectDeg.toFixed(0)+'°'}.`:'Slope unavailable.')
   + ` Direct-beam geometry factor: ${metric.factor===null?'unavailable':metric.factor.toFixed(2)} (${metric.reason}; terrain ray ${horizon} m, ${metric.coverageComplete?'within available tile':'incomplete coverage'}). Not irradiance or daily yield; excludes atmospheric and canopy/building shadows.`;
 }
 get('[data-analyze]').addEventListener('click',async()=>{
  controller?.abort();clearMap();const c=controller=new AbortController();tile=undefined;seed=undefined;resetAssumption();seedCol.value=seedRow.value='';ctx?.clearRect(0,0,256,256);info.textContent='Loading terrain…';solar.textContent='';
  try{const p=getPoint();loadedProbe={lng:p.lng,lat:p.lat};const t=await loadDemTile(p.lng,p.lat,12,AbortSignal.any([c.signal,AbortSignal.timeout(15000)]));if(c!==controller||refresh())return;
   tile=t;draw();updateSolar();info.textContent=`DEM tile z${t.z}/${t.x}/${t.y}; nominal sampling ~${t.grid.cellWidthM.toFixed(0)} m/cell (not source accuracy), ${t.retrievedAt}. White: selected point. Choose scenario water seed. Source: AWS Terrain Tiles. ${demProvenanceLabel(t.provenance)}`;
  }catch(e){if(c===controller)info.textContent='DEM unavailable: '+String(e);}
 });
 canvas.addEventListener('click',e=>{
  if(refresh()||!tile)return;const box=canvas.getBoundingClientRect();
  const col=Math.min(255,Math.max(0,Math.floor((e.clientX-box.left)/box.width*256))),row=Math.min(255,Math.max(0,Math.floor((e.clientY-box.top)/box.height*256)));
  setSeed(col,row);
 });
 function setSeed(col:number,row:number){
  if(refresh()||!tile)return;
  if(!Number.isInteger(col)||!Number.isInteger(row)||col<0||row<0||col>255||row>255){info.textContent='Seed row and column must be integers from 0 to 255.';return;}
  seedCol.value=String(col);seedRow.value=String(row);seed={col,row};resetAssumption();draw();const p=tileCellLngLat(tile.x,tile.y,tile.z,col,row);
  info.textContent=`Seed selected (${p.lat.toFixed(4)}°, ${p.lng.toFixed(4)}°), DEM elevation ${Number.isFinite(tile.grid.elevationM[row*256+col])?'≈ '+Math.round(tile.grid.elevationM[row*256+col])+' m':'unavailable'}. Select the scenario interpretation checkbox if you intend this cell as a water source; not a verified water observation.`;
 }
 get('[data-seed-set]').addEventListener('click',()=>{if(seedCol.value===''||seedRow.value===''){info.textContent='Enter seed row and column first.';return;}setSeed(Number(seedCol.value),Number(seedRow.value));});
 level.addEventListener('input',()=>{resetAssumption();draw();info.textContent='Water level changed; reconfirm seed assumption and rerun connectivity screening.';});
 for(const control of [seedCol,seedRow])control.addEventListener('input',()=>{seed=undefined;resetAssumption();draw();info.textContent='Seed coordinates changed; set and confirm the seed again.';});
 confirmSeed.addEventListener('change',()=>{
  if(refresh())return;
  if(!confirmSeed.checked){resetAssumption();draw();info.textContent='Seed assumption withdrawn; screening cleared.';return;}
  if(!tile||!seed||level.value===''||!level.checkValidity()){resetAssumption();info.textContent='Load terrain, set a seed and valid level before confirming its scenario interpretation.';return;}
  try{assumption=seedAssumption(tile,seed,Number(level.value));info.textContent='Scenario seed interpretation recorded. No water presence or tidal datum independently verified.';}catch(e){resetAssumption();info.textContent=String(e);}
 });
 get('[data-reset]').addEventListener('click',()=>{seed=undefined;resetAssumption();seedCol.value=seedRow.value='';draw();info.textContent='Water seed cleared.';});
 get('[data-run]').addEventListener('click',()=>{
   if(refresh())return;
   if(!tile||!seed){info.textContent='Load terrain and set a scenario water seed first.';return;}
   try{if(level.value===''||!level.checkValidity())throw new Error('Enter a valid water level in metres.');const current=seedAssumption(tile,seed,Number(level.value));if(!confirmSeed.checked||!assumptionMatches(assumption,current))throw new Error('Confirm this seed interpretation for the selected water level first.');const r=connectedFlood(tile.grid,Number(level.value),[seed]);status=r.status;draw();
   info.textContent=`Connected area including existing water: ${(r.connectedAreaM2/1e6).toFixed(2)} km². Below-level not reached: ${r.unreachedCells} cells. Missing: ${r.unknownCells} cells. Entire estimates limited to this tile; no cross-boundary connectivity.`;
   }catch(e){status=undefined;draw();info.textContent=String(e);}
 });
 get('[data-sun]').addEventListener('click',updateSolar);
 return ()=>{window.clearInterval(timer);controller?.abort();clearMap();panel.remove();};
}
