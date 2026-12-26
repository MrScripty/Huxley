import {parseSolarResource,solarResourceAt,selectedResourceMonth,months,monthLabels,type SolarResourceCell} from './resource-data';
const asset='data/nasa-power-palawan-2001-2025.json';
const format=(n:number|null)=>n===null?'Unavailable':n.toFixed(4)+' kWh/m²/day';
export function mountSolarResourcePanel(anchor:HTMLElement,getPoint:()=>{lng:number;lat:number},date:HTMLInputElement){
 const section=document.createElement('section');
 section.id='solar-resource';
 section.innerHTML=`<h2>Regional solar energy climatology</h2><p class="muted">NASA POWER all-sky surface shortwave downward energy on a horizontal surface: monthly mean daily energy, January 2001–December 2025; CERES SYN1DEG 1°×1° native cell (~110 km), local solar time. This is separate from geometric sunlight and terrain rays, not instantaneous irradiance or site/roof/shade/PV yield.</p><button type="button" id="solar-resource-load">Load regional climatology</button><p id="solar-resource-status" class="muted" role="status">Not loaded.</p><div id="solar-resource-values" hidden><div class="metrics"><div><label id="solar-resource-selected-label">Selected month</label><strong id="solar-resource-selected">—</strong></div><div><label>Annual mean daily (source ANN)</label><strong id="solar-resource-annual">—</strong></div></div><table style="width:100%;font-size:11px;margin-top:8px" aria-label="Monthly mean daily horizontal solar energy"><thead><tr><th scope="col">Month</th><th scope="col">kWh/m²/day</th><th scope="col">0–8 scale</th></tr></thead><tbody id="solar-resource-months"></tbody></table></div><p class="muted">The selected month follows the Sunlight geometry date above; changing year/time does not change this 25-year climatology. Cell values may mix land and ocean; no interpolation. Does not measure local cloud conditions, building or vegetation shadows, slope energy, actual sunlight received at a point, or solar-panel production.</p><p class="muted">Data: NASA Langley Research Center POWER project, NASA Earth Science Division. POWER Climatology API v2.10.2, accessed 26 December 2026. <a href="https://power.larc.nasa.gov/docs/services/api/temporal/climatology/" target="_blank" rel="noopener noreferrer">Methods</a> · <a href="https://registry.opendata.aws/nasa-power/" target="_blank" rel="noopener noreferrer">Source / CC BY 4.0</a>.</p>`;
 anchor.after(section);
 const output=section.querySelector<HTMLElement>('#solar-resource-values')!,status=section.querySelector<HTMLElement>('#solar-resource-status')!,load=section.querySelector<HTMLButtonElement>('#solar-resource-load')!,rows=section.querySelector<HTMLTableSectionElement>('#solar-resource-months')!,selected=section.querySelector<HTMLElement>('#solar-resource-selected')!,label=section.querySelector<HTMLElement>('#solar-resource-selected-label')!,annual=section.querySelector<HTMLElement>('#solar-resource-annual')!;
 let data:SolarResourceCell[]|undefined,loading=false;
 const pointChanged=()=>{
  if(!data)return;
  const cell=solarResourceAt(data,getPoint());
  output.hidden=!cell;
  if(!cell){status.textContent='Selected point outside this 25-cell regional snapshot; source unavailable here.';return;}
  status.textContent=`Native source cell center ${cell.lat.toFixed(1)}° N, ${cell.lng.toFixed(1)}° E · covers ${cell.lat-.5}–${cell.lat+.5}° N, ${cell.lng-.5}–${cell.lng+.5}° E.`;
  const month=selectedResourceMonth(date.value);
  label.textContent=month?monthLabels[months.indexOf(month)]+' mean daily':'Selected month unavailable';
  selected.textContent=month?format(cell.energy[month]):'Unavailable';
  annual.textContent=format(cell.energy.ANN);
  rows.replaceChildren();
  for(const [i,m] of months.entries()){
   const tr=rows.insertRow(),name=document.createElement('th');name.scope='row';name.textContent=monthLabels[i];name.style.textAlign='left';tr.append(name);
   const n=cell.energy[m],value=tr.insertCell();value.textContent=n===null?'Unavailable':n.toFixed(4);
   const visual=tr.insertCell(),bar=document.createElement('span');bar.style.cssText='display:block;height:7px;background:#edbd78;border-radius:2px;width:'+(n===null?0:Math.min(100,n/8*100))+'%';bar.setAttribute('aria-hidden','true');visual.append(bar);
   if(m===month){tr.style.fontWeight='bold';tr.setAttribute('aria-current','true');}
  }
 };
 load.addEventListener('click',async()=>{
  if(loading||data)return;
  loading=true;load.disabled=true;status.textContent='Loading NASA POWER snapshot…';
  try{const r=await fetch(new URL(asset,document.baseURI));if(!r.ok)throw Error('Source fetch failed.');data=parseSolarResource(await r.json());pointChanged();load.hidden=true;}
  catch{status.textContent='NASA POWER snapshot unavailable. Retry loading.';load.disabled=false;}
  loading=false;
 });
 date.addEventListener('input',pointChanged);date.addEventListener('change',pointChanged);
 return {pointChanged};
}
