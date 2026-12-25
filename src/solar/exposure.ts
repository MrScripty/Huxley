export interface ExposureSample {
 durationHours:number; elevationDeg:number; incidence:number|null; coverageComplete:boolean; shadowed:boolean;
}
/** Interval midpoint integration. Hours in partial/missing data are unknown, not zero.
 * Beam-equivalent hours are normalized incidence × time, not kWh/m². */
export function integrateDirectExposure(samples:readonly ExposureSample[]){
 let daylightHours=0,visibleHours=0,blockedHours=0,unknownHours=0,beamEquivalentHours=0,unknownBeamHours=0,duration=0;
 for(const s of samples){
  if(!Number.isFinite(s.durationHours)||s.durationHours<=0||!Number.isFinite(s.elevationDeg)||s.elevationDeg< -90||s.elevationDeg>90||s.incidence!==null&&(!Number.isFinite(s.incidence)||s.incidence<0||s.incidence>1))throw Error('Invalid exposure sample');
  duration+=s.durationHours;if(s.elevationDeg<=0)continue;
  daylightHours+=s.durationHours;
  // An observed silhouette that blocks the ray proves shadow within available data, even if farther coverage absent.
  if(s.shadowed){blockedHours+=s.durationHours;continue;}
  if(!s.coverageComplete||s.incidence===null){unknownHours+=s.durationHours;unknownBeamHours+=s.durationHours;continue;}
  visibleHours+=s.durationHours;beamEquivalentHours+=s.incidence*s.durationHours;
 }
 return {duration,daylightHours,visibleHours,blockedHours,unknownHours,beamEquivalentHours,
 potentialVisibleHoursUpper:visibleHours+unknownHours,potentialBeamHoursUpper:beamEquivalentHours+unknownBeamHours};
}
export function philippinesDayIntervals(date:string,minutes=10):{time:Date;durationHours:number}[]{
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isSafeInteger(minutes)||minutes<1||minutes>60)throw Error('Invalid date or interval');
 const start=Date.parse(date+'T00:00:00+08:00');
 if(!Number.isFinite(start)||new Date(start+8*3600000).toISOString().slice(0,10)!==date)throw Error('Invalid date');
 const result=[];for(let i=0;i<1440;i+=minutes){const dt=Math.min(minutes,1440-i);result.push({time:new Date(start+(i+dt/2)*60000),durationHours:dt/60});}
 return result;
}

/** Twelve representative dates (not monthly averages, totals, or weather climatology). */
export function representativeMonthDates(year:number):string[]{
 if(!Number.isSafeInteger(year)||year<1000||year>9999)throw Error('Invalid comparison year');
 return Array.from({length:12},(_,i)=>`${year}-${String(i+1).padStart(2,'0')}-15`);
}
/** Reuse one physical location/terrain and identical sampling protocol for every date. */
export function compareSeasonalExposure(year:number, sample:(time:Date,durationHours:number)=>ExposureSample){
 return representativeMonthDates(year).map(date=>({date,...integrateDirectExposure(philippinesDayIntervals(date).map(({time,durationHours})=>sample(time,durationHours)))}));
}
