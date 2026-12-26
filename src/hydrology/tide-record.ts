export const tideSource='https://uhslc.soest.hawaii.edu/erddap/tabledap/global_hourly_rqds.csv?time,sea_level,quality,reference_datum&uhslc_id=380&time%3E=2013-11-06T00:00:00Z&time%3C2013-11-11T00:00:00Z';
export const tideMetadata='https://uhslc.soest.hawaii.edu/erddap/info/global_hourly_rqds/index.html';
export const tideStationMetadata='https://uhslc.soest.hawaii.edu/rqds/pacific/doc/qa380a.dmt';
export const tideCredit='Caldwell, Merrifield & Thompson, JASL/UHSLC Research Quality Tide Gauge Data, NOAA NCEI, 10.7289/V5V40S7W. Station 380A, NAMRIA contributor; retrieved 26 Dec 2026 UTC.';
export type TideSample={timeUtc:string;relativeLevelM:number|null;quality:number};
const START=Date.parse('2013-11-06T00:00:00Z'),N=120;
/** Parse the pinned station subset only; preserve missing hours, local station zero, and UTC. */
export function parseHistoricalTide(csv:string):TideSample[]{
 const rows=csv.trim().split(/\r?\n/);if(rows.length!==N+2||rows[0]!=='time,sea_level,quality,reference_datum'||rows[1]!=='UTC,millimeters,,')throw Error('Unexpected tide record schema or row count');
 return rows.slice(2).map((row,i)=>{const [timeUtc,level,q,datum,...rest]=row.split(',');
  if(rest.length||Date.parse(timeUtc)!==START+i*3600000||datum!=='station zero'||q!=='4'||level!=='NaN'&&(!/^-?\d+$/.test(level)||!Number.isSafeInteger(Number(level))))throw Error('Unexpected tide record time, datum, quality or units');
  return {timeUtc,relativeLevelM:level==='NaN'?null:Number(level)/1000,quality:Number(q)};
 });
}
export function summarizeTide(samples:readonly TideSample[]){
 const finite=samples.filter((s):s is TideSample&{relativeLevelM:number}=>s.relativeLevelM!==null&&Number.isFinite(s.relativeLevelM));if(!finite.length)return {count:0,missing:samples.length,min:null,max:null};
 const min=finite.reduce((a,b)=>b.relativeLevelM<a.relativeLevelM?b:a),max=finite.reduce((a,b)=>b.relativeLevelM>a.relativeLevelM?b:a);return {count:finite.length,missing:samples.length-finite.length,min,max};
}
