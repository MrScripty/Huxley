import {loadDemTile,tileCellLngLat} from '../hazards/dem';
import {sunlightFactor,slopeAspect} from '../hazards/terrain';
import {solarPosition,type Point} from '../geo';
import {sameProbe} from '../hazards/provenance';
import {integrateDirectExposure,philippinesDayIntervals,compareSeasonalExposure,type ExposureSample} from './exposure';
export function mountDailySolarPanel(container:HTMLElement,getPoint:()=>{lat:number;lng:number}){
 const section=document.createElement('section');section.innerHTML='<h2>Daily terrain sunlight screening</h2><p>Evaluate geometric sun and nearby terrain silhouette at 10-minute intervals on a Philippine calendar day. Not irradiance, roof shading, photovoltaic yield or measured annual exposure.</p><label>Philippine local date <input type="date" data-date></label><button data-run>Evaluate selected point</button><button data-seasonal-run>Compare 12 representative dates</button><p role="status">No terrain sampled.</p><div data-intervals style="display:grid;grid-template-columns:repeat(24,1fr);gap:1px"></div><p>Yellow: terrain ray clear within sampled distance; dark blue: below geometric horizon; purple: sampled terrain shadow; gray: unresolved. Beyond-distance terrain, canopy, buildings and atmospheric attenuation are excluded even for complete rays.</p><div data-seasonal></div>';
 container.append(section);const date=section.querySelector<HTMLInputElement>('[data-date]')!,status=section.querySelector<HTMLElement>('[role=status]')!,chart=section.querySelector<HTMLElement>('[data-intervals]')!;
 const seasonal=section.querySelector<HTMLElement>('[data-seasonal]')!;
 date.value=new Date(Date.now()+8*3600000).toISOString().slice(0,10);
 let controller:AbortController|undefined,selected:Point|undefined;
 function invalidatePoint(){
  if(!selected||sameProbe(selected,getPoint()))return false;
  controller?.abort();controller=undefined;selected=undefined;status.textContent='Map point changed; rerun daily exposure.';chart.replaceChildren();seasonal.replaceChildren();return true;
 }
 const timer=window.setInterval(invalidatePoint,200);
 date.addEventListener('input',()=>{controller?.abort();controller=undefined;selected=undefined;status.textContent='Date changed; rerun exposure.';chart.replaceChildren();seasonal.replaceChildren();});
 async function run(includeSeasonal:boolean){
  controller?.abort();const c=controller=new AbortController(),day=date.value;chart.replaceChildren();seasonal.replaceChildren();status.textContent='Loading local terrain and calculating daily exposure…';
  try{
   const intervals=philippinesDayIntervals(day),p=getPoint();selected={lng:p.lng,lat:p.lat};const t=await loadDemTile(p.lng,p.lat,12,AbortSignal.any([c.signal,AbortSignal.timeout(15000)]));if(controller!==c||invalidatePoint())return;
   const g=t.grid,cell=t.centerCell,position=tileCellLngLat(t.x,t.y,t.z,cell.col,cell.row),slope=slopeAspect(g,cell),horizon=1000;
   const sample=(time:Date,durationHours:number):ExposureSample=>{
    const sun=solarPosition(time,position),factor=sunlightFactor(g,cell,sun,horizon);
    return {durationHours,elevationDeg:sun.elevation,incidence:factor.factor,coverageComplete:factor.coverageComplete,shadowed:factor.reason==='terrain-shadow'};
   };
   const samples=intervals.map(({time,durationHours})=>sample(time,durationHours));
   const r=integrateDirectExposure(samples);
   samples.forEach((s,i)=>{const span=document.createElement('span');span.style.cssText='height:.8em;background:'+(s.elevationDeg<=0?'#253957':s.shadowed?'#7b5199':s.coverageComplete&&s.incidence!==null?'#f2c65e':'#73777b');span.title=new Date(intervals[i].time.getTime()+8*3600000).toISOString().slice(11,16)+' PHT';chart.append(span);});
   const hrs=(h:number)=>h.toFixed(1);
   status.textContent=`${day} PHT at ${position.lat.toFixed(4)}, ${position.lng.toFixed(4)}: geometric daylight ${hrs(r.daylightHours)} h; locally clear ${hrs(r.visibleHours)}–${hrs(r.potentialVisibleHoursUpper)} h, known terrain-shadowed ${hrs(r.blockedHours)} h, unresolved daylight ${hrs(r.unknownHours)} h. Direct incidence equivalent ${hrs(r.beamEquivalentHours)}–${hrs(r.potentialBeamHoursUpper)} h of unit beam under stated assumptions. ${slope?'Slope '+slope.slopeDeg.toFixed(1)+'°':'Unresolved slope'}. DEM z${t.z}/${t.x}/${t.y}; 1 km terrain ray, approximate ${g.cellWidthM.toFixed(0)} m sampling; retrieved ${t.retrievedAt}. Terrain contributor/datum details not established by this estimate.`;
   if(includeSeasonal){
    const heading=document.createElement('h3');heading.textContent='Seasonal comparison';
    const note=document.createElement('p');note.textContent='15th of each month in the selected year, same point and DEM, 10-minute intervals. These are representative geometric days, not monthly averages or annual energy. Ranges include unresolved terrain rays; they are not confidence intervals.';
    const table=document.createElement('table');const head=table.createTHead().insertRow();
    for(const label of ['Date (PHT)','Daylight (h)','Locally clear (h)','Known shadow (h)','Unresolved (h)','Unit-beam equivalent (h)']){const th=document.createElement('th');th.scope='col';th.textContent=label;head.append(th);}
    const body=table.createTBody();
    for(const m of compareSeasonalExposure(Number(day.slice(0,4)),sample)){const row=body.insertRow();for(const value of [m.date,hrs(m.daylightHours),hrs(m.visibleHours)+'–'+hrs(m.potentialVisibleHoursUpper),hrs(m.blockedHours),hrs(m.unknownHours),hrs(m.beamEquivalentHours)+'–'+hrs(m.potentialBeamHoursUpper)])row.insertCell().textContent=value;}
    const scroll=document.createElement('div');scroll.style.cssText='max-width:100%;overflow-x:auto';scroll.tabIndex=0;scroll.setAttribute('aria-label','Scrollable monthly sunlight comparison');scroll.append(table);seasonal.append(heading,note,scroll);
   }
  }catch(e){if(controller===c)status.textContent='Exposure unavailable: '+String(e);}
 }
 section.querySelector('[data-run]')!.addEventListener('click',()=>void run(false));
 section.querySelector('[data-seasonal-run]')!.addEventListener('click',()=>void run(true));
 return ()=>{window.clearInterval(timer);controller?.abort();section.remove();};
}
