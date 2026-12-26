import type {Map as GLMap} from 'maplibre-gl';
import {BATHYMETRY_LAYER_ID,overlayBefore,repairOverlays} from './overlay-order';
import {offshoreGrid,offshoreExamples,parseOffshoreGrid,sampleOffshore,offshoreCell,projectedOffshoreRow,depthBands,type OffshoreGrid} from './bathymetry-data';
const zoomMin=5,zoomMax=13;
const credit='<a href="https://doi.org/10.5285/4f68d5c7-45eb-f999-e063-7086abc036fa">GEBCO_2026 Grid</a> · GEBCO Bathymetric Compilation Group 2026 (2026)';
function image(data:OffshoreGrid){
 const {width,height,west,east,south,north}=offshoreGrid;
 const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
 const ctx=canvas.getContext('2d');if(!ctx)throw Error('Offshore raster renderer unavailable.');
 const pixels=ctx.createImageData(width,height);
 for(let row=0;row<height;row++){const sourceRow=projectedOffshoreRow(row);for(let col=0;col<width;col++){
  const cell=offshoreCell(data,col,sourceRow);if(!cell)continue;
  const color=depthBands.find(b=>cell.depth<=b.max)!.color,i=(row*width+col)*4;
  pixels.data.set([...color,224],i);
 }}
 ctx.putImageData(pixels,0,0);
 return {url:canvas.toDataURL(),coordinates:[[west,north],[east,north],[east,south],[west,south]] as [[number,number],[number,number],[number,number],[number,number]]};
}
export function mountBathymetryPanel(container:HTMLElement,getPoint:()=>{lng:number,lat:number},visit:(p:{lng:number,lat:number})=>void){
 const section=document.createElement('section');
 section.innerHTML=`<h2>Regional offshore bathymetry</h2><label class="toggle"><input type="checkbox" id="bathymetry" />GEBCO 2026 seafloor depth bands</label><p class="muted">Broad regional context only. ~0.9 km preview from native ~460 m cells; nominal mean sea level, shallow-water vertical datums may differ. Excluded coastal, shallow and unqualified cells are unknown. No navigation, harbor-depth, engineering or flood use. Separate from land DEM.</p><button type="button" id="bathymetry-example">Visit offshore example</button><p id="bathymetry-status" role="status" class="muted">Disabled · zoom 5–12 only.</p><div id="bathymetry-legend" hidden></div><p id="bathymetry-probe" class="callout">Enable the regional layer to examine a selected point.</p><p class="muted">${credit}. <a href="https://www.gebco.net/data-products-gridded-bathymetry-data/gebco2026-grid" target="_blank" rel="noopener noreferrer">Source, public-domain terms and limitations</a>. Direct source-type classes do not establish independently verified or current depths.</p>`;
 container.append(section);
 const box=section.querySelector<HTMLInputElement>('#bathymetry')!,status=section.querySelector<HTMLElement>('#bathymetry-status')!,probe=section.querySelector<HTMLElement>('#bathymetry-probe')!,legend=section.querySelector<HTMLElement>('#bathymetry-legend')!,example=section.querySelector<HTMLButtonElement>('#bathymetry-example')!;
 legend.innerHTML=depthBands.map(b=>`<span style="display:inline-block;width:14px;height:12px;background:rgb(${b.color.join(',')})"></span> ${b.label}<br>`).join('')+'Transparent: unqualified / unknown';
 let map:GLMap|undefined,data:OffshoreGrid|undefined,inFlight=false,failed=false;
 const pointChanged=()=>{
  if(!box.checked){probe.textContent='Enable the regional layer to examine a selected point.';return;}
  if(!map||map.getZoom()<zoomMin||map.getZoom()>=zoomMax){probe.textContent='Zoom out to regional zoom 5–12. Nearshore/local depths are unavailable.';return;}
  if(!data){probe.textContent=failed?'Offshore source unavailable. Toggle off/on to retry.':'Waiting for the regional offshore source.';return;}
  const cell=sampleOffshore(data,getPoint());
  probe.textContent=cell?`Approximate source depth ${cell.depth.toLocaleString('en-US')} m (signed elevation ${cell.elevation.toLocaleString('en-US')} m). Source cell center ${cell.sourceLat.toFixed(5)}° N, ${cell.sourceLng.toFixed(5)}° E. TID ${cell.sourceType}. Not a point survey.`:'Offshore depth unknown here (outside subset or excluded by the conservative source-grid coastal/shallow mask).';
 };
 const update=async()=>{
  if(!map)return;
  legend.hidden=!box.checked;
  if(!box.checked){if(map.getLayer(BATHYMETRY_LAYER_ID))map.setLayoutProperty(BATHYMETRY_LAYER_ID,'visibility','none');status.textContent='Disabled · zoom 5–12 only.';pointChanged();return;}
  if(data){
   if(!map.getLayer(BATHYMETRY_LAYER_ID)){try{
    if(!map.getSource(BATHYMETRY_LAYER_ID))map.addSource(BATHYMETRY_LAYER_ID,{type:'image',...image(data)});
    map.addLayer({id:BATHYMETRY_LAYER_ID,type:'raster',source:BATHYMETRY_LAYER_ID,minzoom:zoomMin,maxzoom:zoomMax,paint:{'raster-resampling':'nearest','raster-fade-duration':0}},overlayBefore(map.getStyle().layers??[],BATHYMETRY_LAYER_ID));repairOverlays(map);
   }catch{status.textContent='Regional offshore layer unavailable; source probe remains available.';pointChanged();return;}}
   else map.setLayoutProperty(BATHYMETRY_LAYER_ID,'visibility','visible');
   status.textContent='GEBCO 2026 regional source loaded · 218,233 qualified of 259,200 preview cells; 40,967 unknown. Zoom 5–12 only.';pointChanged();return;
  }
  if(inFlight)return;
  failed=false;inFlight=true;status.textContent='Loading the regional offshore source…';pointChanged();
  try{
   const response=await fetch(new URL('data/gebco-2026-offshore.bin.gz',document.baseURI));
   if(!response.ok||!response.body)throw Error('Source fetch failed.');
   data=parseOffshoreGrid(await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  }catch{failed=true;}
  inFlight=false;
  if(failed){if(box.checked)status.textContent='Regional offshore source unavailable. Toggle off/on to retry.';pointChanged();return;}
  void update();
 };
 box.addEventListener('change',()=>void update());
 example.addEventListener('click',()=>{if(!map)return;visit(offshoreExamples);if(!box.checked){box.checked=true;void update();}else pointChanged();});
 return {pointChanged,attach(instance:GLMap){map=instance;map.on('moveend',pointChanged);void update();}};
}
