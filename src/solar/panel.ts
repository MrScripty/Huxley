import {demProvenanceLabel,loadDemTile,tileCellLngLat} from '../hazards/dem';
import {sunlightFactor,slopeAspect} from '../hazards/terrain';
import {solarPosition,type Point} from '../geo';
import {sameProbe} from '../hazards/provenance';
import {integrateDirectExposure,philippinesDayIntervals,type ExposureSample} from './exposure';
export function mountDailySolarPanel(container:HTMLElement,getPoint:()=>{lat:number;lng:number}){
 const section=document.createElement('section');section.innerHTML='<h2>Daily terrain sunlight screening</h2><p>Evaluate geometric sun and nearby terrain silhouette at 10-minute intervals on a Philippine calendar day. Not irradiance, roof shading, photovoltaic yield or annual exposure.</p><label>Philippine local date <input type="date" data-date></label><button data-run>Evaluate selected point</button><p role="status">No terrain sampled.</p><div data-intervals style="display:grid;grid-template-columns:repeat(24,1fr);gap:1px"></div><p>Yellow: terrain ray clear within sampled distance; dark blue: below geometric horizon; purple: sampled terrain shadow; gray: unresolved. Beyond-distance terrain, canopy, buildings and atmospheric attenuation are excluded even for complete rays.</p>';
 container.append(section);const date=section.querySelector<HTMLInputElement>('[data-date]')!,status=section.querySelector<HTMLElement>('[role=status]')!,chart=section.querySelector<HTMLElement>('[data-intervals]')!;
 date.value=new Date(Date.now()+8*3600000).toISOString().slice(0,10);
 let controller:AbortController|undefined,selected:Point|undefined;
 function invalidatePoint(){
  if(!selected||sameProbe(selected,getPoint()))return false;
  controller?.abort();controller=undefined;selected=undefined;status.textContent='Map point changed; rerun daily exposure.';chart.replaceChildren();return true;
 }
 const timer=window.setInterval(invalidatePoint,200);
 date.addEventListener('input',()=>{controller?.abort();controller=undefined;selected=undefined;status.textContent='Date changed; rerun exposure.';chart.replaceChildren();});
 section.querySelector('[data-run]')!.addEventListener('click',async()=>{
  controller?.abort();const c=controller=new AbortController(),day=date.value;chart.replaceChildren();status.textContent='Loading local terrain and calculating daily exposure…';
  try{
   const intervals=philippinesDayIntervals(day),p=getPoint();selected={lng:p.lng,lat:p.lat};const t=await loadDemTile(p.lng,p.lat,12,AbortSignal.any([c.signal,AbortSignal.timeout(15000)]));if(controller!==c||invalidatePoint())return;
   const g=t.grid,cell=t.centerCell,position=tileCellLngLat(t.x,t.y,t.z,cell.col,cell.row),slope=slopeAspect(g,cell),horizon=1000;
   const samples:ExposureSample[]=intervals.map(interval=>{
    const sun=solarPosition(interval.time,position),factor=sunlightFactor(g,cell,sun,horizon);
    return {durationHours:interval.durationHours,elevationDeg:sun.elevation,incidence:factor.factor,coverageComplete:factor.coverageComplete,shadowed:factor.reason==='terrain-shadow'};
   });
   const r=integrateDirectExposure(samples);
   samples.forEach((s,i)=>{const span=document.createElement('span');span.style.cssText='height:.8em;background:'+(s.elevationDeg<=0?'#253957':s.shadowed?'#7b5199':s.coverageComplete&&s.incidence!==null?'#f2c65e':'#73777b');span.title=new Date(intervals[i].time.getTime()+8*3600000).toISOString().slice(11,16)+' PHT';chart.append(span);});
   const hrs=(h:number)=>h.toFixed(1);
   status.textContent=`${day} PHT at ${position.lat.toFixed(4)}, ${position.lng.toFixed(4)}: geometric daylight ${hrs(r.daylightHours)} h; locally clear ${hrs(r.visibleHours)}–${hrs(r.potentialVisibleHoursUpper)} h, known terrain-shadowed ${hrs(r.blockedHours)} h, unresolved daylight ${hrs(r.unknownHours)} h. Direct incidence equivalent ${hrs(r.beamEquivalentHours)}–${hrs(r.potentialBeamHoursUpper)} h of unit beam under stated assumptions. ${slope?'Slope '+slope.slopeDeg.toFixed(1)+'°':'Unresolved slope'}. DEM z${t.z}/${t.x}/${t.y}; 1 km terrain ray, approximate ${g.cellWidthM.toFixed(0)} m sampling; retrieved ${t.retrievedAt}.`;
  }catch(e){if(controller===c)status.textContent='Exposure unavailable: '+String(e);}
 });
 return ()=>{window.clearInterval(timer);controller?.abort();section.remove();};
}
