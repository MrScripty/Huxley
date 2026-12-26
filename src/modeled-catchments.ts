import type {Map as GLMap} from 'maplibre-gl';
import {parseModeledCatchments,selectModeledCatchment,catchmentSource,type Catchments,type CatchmentProperties} from './modeled-catchments-data';
const sourceId='huxley-modeled-catchments',fill=sourceId+'-fill',outline=sourceId+'-outline';
const sourcePath='data/philippines-2023-palawan-catchments.geojson';
const attribution='Boothroyd et al. (2023), University of Glasgow · <a href="'+catchmentSource.url+'">DOI</a> · <a href="'+catchmentSource.license+'">CC BY 4.0</a>';
const fmt=(n:number)=>n.toLocaleString('en-US',{maximumFractionDigits:3});
export function mountModeledCatchments(container:HTMLElement,getPoint:()=>{lng:number;lat:number},visit:(p:{lng:number;lat:number})=>void){
 const section=document.createElement('section');
 section.innerHTML=`<h2>Modeled river catchments</h2><label class="toggle"><input id="modeled-catchments" type="checkbox"/>Show three central mainland catchments</label><p class="muted">Only three studied basins, each over 250 km²; no island-wide coverage. Source names refer to catchments, not municipalities. Published February 2023 from 2013 airborne IfSAR 5 m elevation, resampled to 10 m and D8 delineation; display polygons simplified at 50 projected m, not survey accuracy. Not raw terrain or a validated flood model.</p><p id="modeled-catchments-status" class="muted" role="status">Disabled.</p><div id="modeled-catchment-examples"></div><div id="modeled-catchment-probe" class="callout">Enable to inspect a selected source basin.</div><p class="muted">Attributes are retained source metrics, not calculations from simplified shapes. Vertical datum unspecified in the source record; no comparison with the Huxley land DEM. No current measured discharge, water availability, legal boundaries, rights, or flood forecasts. Separate from the Puerto Princesa 2024 area-only catchment list.</p><p class="muted">${attribution} · <a href="${catchmentSource.paper}" target="_blank" rel="noopener noreferrer">Research methods</a>.</p>`;
 container.append(section);
 const box=section.querySelector<HTMLInputElement>('#modeled-catchments')!,status=section.querySelector<HTMLElement>('#modeled-catchments-status')!,probe=section.querySelector<HTMLElement>('#modeled-catchment-probe')!,examples=section.querySelector<HTMLElement>('#modeled-catchment-examples')!;
 let map:GLMap|undefined,data:Catchments|undefined,loading=false,failed=false;
 const selected=(p:CatchmentProperties)=>{
  probe.replaceChildren();
  const heading=document.createElement('strong');heading.textContent=p.New_Name+' · modeled catchment';probe.append(heading);
  const measures:[[string,number,string], ...[string,number,string][]]=[
   ['Published drainage area',p.Catch_area,' km²'],['Mean catchment elevation',p.Catch_elev,' m'],['Mean catchment slope',p.Catch_slp,'°'],
   ['Elevation relief',p.Catch_rel,' m'],['Hypsometric integral',p.Catch_hyp,''],['Gravelius compactness',p.Catch_comp,''],
   ['Maximum Strahler order',p.Max_s_ord,''],['Total modeled stream length',p.Tot_s_len,' km'],
   ['Mean modeled stream length',p.Mean_s_len,' km'],['Trunk stream length',p.Trnk_s_len,' km'],
   ['Mean stream gradient',p.Mean_s_slp,' m/m'],['Drainage density',p.Drainage_D,' km/km²']
  ];
  for(const [label,value,unit] of measures){const row=document.createElement('div');row.textContent=label+': '+fmt(value)+unit;probe.append(row);}
  const note=document.createElement('p');note.textContent='Stream metrics use the source 1 km² upstream-area threshold; not surveyed channel extents.';probe.append(note);
 };
 const pointChanged=()=>{
  if(!box.checked){probe.textContent='Enable to inspect a selected source basin.';return;}
  if(!data){probe.textContent=failed?'Source unavailable; toggle off/on to retry.':'Waiting for modeled catchment source.';return;}
  if(!map||map.getZoom()<5||map.getZoom()>=14){probe.textContent='Use regional zoom 5–13; simplified geometry is not for a street-level boundary decision.';return;}
  const hit=selectModeledCatchment(data,getPoint());
  if(hit.state==='selected')selected(hit.feature.properties);
  else probe.textContent=hit.state==='ambiguous'?'Uncertain generalized boundary; no single source catchment assigned.':'No matching source catchment here. Smaller/unselected basins may exist.';
 };
 const update=async()=>{
  if(!map)return;
  examples.hidden=!box.checked;
  if(!box.checked){
   for(const layer of [fill,outline])if(map.getLayer(layer))map.setLayoutProperty(layer,'visibility','none');
   status.textContent='Disabled.';pointChanged();return;
  }
  if(data){
   try{
    if(!map.getSource(sourceId))map.addSource(sourceId,{type:'geojson',data,attribution});
    const before=map.getStyle().layers?.find(l=>l.type==='symbol'||('source-layer' in l&&['transportation','building'].includes(l['source-layer']??''))||l.id==='huxley-geology'||l.id==='huxley-vegetation')?.id;
    if(!map.getLayer(fill))map.addLayer({id:fill,type:'fill',source:sourceId,minzoom:5,maxzoom:14,paint:{'fill-color':'#45b6a0','fill-opacity':.28}},before);
    if(!map.getLayer(outline))map.addLayer({id:outline,type:'line',source:sourceId,minzoom:5,maxzoom:14,paint:{'line-color':'#63e4cb','line-width':2}},before);
    for(const layer of [fill,outline])map.setLayoutProperty(layer,'visibility','visible');
    status.textContent='Loaded 3 of 128 national studied catchments · central Palawan only.';
   }catch{status.textContent='Map boundary display unavailable; source probe remains available.';}
   if(!examples.children.length)for(const f of data.features){
    const button=document.createElement('button');button.type='button';button.textContent='Visit '+f.properties.New_Name+' catchment';
    button.addEventListener('click',()=>visit({lng:f.properties.example[0],lat:f.properties.example[1]}));examples.append(button);
   }
   pointChanged();return;
  }
  if(loading)return;
  loading=true;failed=false;status.textContent='Loading modeled catchments…';pointChanged();
  try{
   const response=await fetch(new URL(sourcePath,document.baseURI));
   if(!response.ok)throw Error('Source fetch failed.');
   data=parseModeledCatchments(await response.json());
  }catch{failed=true;}
  loading=false;
  if(failed){if(box.checked)status.textContent='Modeled catchment source unavailable. Toggle off/on to retry.';pointChanged();return;}
  void update();
 };
 box.addEventListener('change',()=>void update());
 return {pointChanged,attach(instance:GLMap){map=instance;map.on('moveend',pointChanged);void update();}};
}
