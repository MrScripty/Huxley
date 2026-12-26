export const months=['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'] as const;
export const monthLabels=['January','February','March','April','May','June','July','August','September','October','November','December'] as const;
type Month=typeof months[number];
const parameter='ALLSKY_SFC_SW_DWN';
export type SolarResourceCell={lng:number;lat:number;energy:Record<Month|'ANN',number|null>};
export function parseSolarResource(value:unknown):SolarResourceCell[]{
 const raw=value as {type?:string;header?:{api?:{version?:string};sources?:string[];fill_value?:number;time_standard?:string;start?:string;end?:string};parameters?:Record<string,{units?:string}>;features?:Array<{type?:string;geometry?:{type?:string;coordinates?:number[]};properties?:{parameter?:Record<string,Record<string,number>>}}>};
 const h=raw?.header;
 if(raw?.type!=='FeatureCollection'||h?.api?.version!=='v2.10.2'||h?.sources?.length!==1||h.sources[0]!=='SYN1DEG'||h.fill_value!==-999||h.time_standard!=='LST'||h.start!=='20010101'||h.end!=='20251231'||raw.parameters?.[parameter]?.units!=='kW-hr/m^2/day'||!Array.isArray(raw.features)||raw.features.length!==25)throw Error('Unexpected NASA POWER resource snapshot metadata.');
 const seen=new Set<string>();
 return raw.features.map(f=>{
  const coord=f?.geometry?.coordinates,v=f?.properties?.parameter?.[parameter];
  if(f?.type!=='Feature'||f.geometry?.type!=='Point'||!Array.isArray(coord)||coord.length!==3||!v)throw Error('Invalid solar resource cell.');
  const [lng,lat]=coord,key=lng+','+lat;
  if(!Number.isFinite(lng)||!Number.isFinite(lat)||lng<116.5||lng>120.5||lat<8.5||lat>12.5||(lng-.5)%1!==0||(lat-.5)%1!==0||seen.has(key))throw Error('Invalid solar resource cell center.');
  seen.add(key);
  const energy={} as SolarResourceCell['energy'];
  for(const m of [...months,'ANN'] as const){
   const x=v[m];if(x===-999)energy[m]=null;
   else if(!Number.isFinite(x)||x<0||x>24)throw Error('Invalid solar energy value.');
   else energy[m]=x;
  }
  return {lng,lat,energy};
 });
}
export function solarResourceAt(cells:SolarResourceCell[],p:{lng:number;lat:number}){
 if(!Number.isFinite(p.lng)||!Number.isFinite(p.lat)||p.lng<116||p.lng>=121||p.lat<8||p.lat>=13)return null;
 return cells.find(c=>c.lng===Math.floor(p.lng)+.5&&c.lat===Math.floor(p.lat)+.5)??null;
}
export function selectedResourceMonth(date:string):Month|null{
 const m=/^\d{4}-(0[1-9]|1[0-2])-\d{2}(?:T|$)/.exec(date);
 return m?months[Number(m[1])-1]:null;
}
