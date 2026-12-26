import {landDensity,landDensitySource,landAreaBasis,densityDate} from './land-resource-snapshot.ts';
import type {ResourceData} from './opportunity-context';
type Source={id:string;title:string;url:string;release:string;license:string};
type Population={id:string;name:string;level:string;value:number;sourceId:string};
type Economy={id:string;realGdpPhp:number;growthPercent:number;gdpPerCapitaPhp:number;gdpSourceId:string;perCapitaSourceId:string;majorSectorShares:{id:string;label:string;sharePercent:number;sourceId:string}[];industryShares:{id:string;label:string;sharePercent:number;sourceId:string}[]};
export type AreaDataset={schemaVersion:number;population:{asOf:string;areas:Population[]};economy:{year:number;currency:string;priceBasis:string;areas:Economy[]};sources:Source[]};
type Value={value:number;unit:string;date:string;basis:string;source:Source};
type Row={label:string;first:Value|null;second:Value|null};
type AreaComparison={first:Population;second:Population;rows:Row[]};
const officialScope=(area:Population)=>area.id==='palawan-province'&&area.level==='province'||area.id==='puerto-princesa'&&area.level==='highly-urbanized-city';
function unique<T>(values:readonly T[],predicate:(v:T)=>boolean):T|undefined{const found=values.filter(predicate);return found.length===1?found[0]:undefined;}
function value(amount:number,unit:string,date:string,basis:string,source:Source|undefined):Value|null{
 return Number.isFinite(amount)&&amount>=0&&source&&date?{value:amount,unit,date,basis,source}:null;
}
function economy(d:AreaDataset,area:Population):Economy|undefined{
 return officialScope(area)?unique(d.economy.areas,row=>row.id===area.id):undefined;
}
function econMetric(d:AreaDataset,area:Population,key:'realGdpPhp'|'gdpPerCapitaPhp'):Value|null{
 const r=economy(d,area);if(!r||d.economy.currency!=='PHP'||!d.economy.priceBasis)return null;
 return value(r[key],'PHP',String(d.economy.year),d.economy.priceBasis+(key==='gdpPerCapitaPhp'?'; PSA population projection denominator':''),unique(d.sources,s=>s.id===(key==='realGdpPhp'?r.gdpSourceId:r.perCapitaSourceId)));
}
function share(d:AreaDataset,area:Population,id:string):Value|null{
 const r=economy(d,area),s=r&&unique([...r.majorSectorShares,...r.industryShares],x=>x.id===id);
 if(!s||s.sharePercent>100)return null;
 return value(s.sharePercent,'%',String(d.economy.year),'share of real GDP; not local service availability',unique(d.sources,x=>x.id===s.sourceId));
}
function social(d:ResourceData|undefined,area:Population,metric:string):Value|null{
 if(!d||!officialScope(area)||!unique(d.scopes,x=>x.id===area.id))return null;
 const r=unique(d.series,x=>x.id===area.id+'-'+metric&&x.scopeId===area.id);
 if(!r)return null;
 const expected=metric==='income'||metric==='expenditure'?'PHP':'percent';
 if(r.unit!==expected)return null;
 const available=Object.entries(r.values).filter(([year,amount])=>/^\d{4}$/.test(year)&&Number.isFinite(amount)&&amount>=0&&(expected!=='percent'||amount<=100)).sort(([a],[b])=>b.localeCompare(a));
 if(!available.length)return null;
 const [year,amount]=available[0];return value(amount,expected==='percent'?'%':expected,year,year==='2025'?'PSA survey; preliminary where marked':'PSA published survey',unique(d.sources,x=>x.id===r.sourceId));
}
/** Exact IDs only. Provincial aggregates never stand in for a municipality.
 * Ambiguous production scope and combined fisheries scope deliberately omitted. */
export function compareAreas(d:AreaDataset,resources:ResourceData|undefined,firstId:string,secondId:string):AreaComparison|null{
 const first=unique(d.population.areas,a=>a.id===firstId),second=unique(d.population.areas,a=>a.id===secondId);
 if(!first||!second||first.id===second.id)return null;
 const pair=(label:string,metric:(a:Population)=>Value|null):Row=>({label,first:metric(first),second:metric(second)});
 const rows=[
 pair('Population (2024 census)',a=>value(a.value,'persons',d.population.asOf,'official census',unique(d.sources,s=>s.id===a.sourceId))),
 pair('Land area (official 2019 denominator)',a=>{const row=landDensity(a.id,a.value,d.population.asOf);return row?value(row.areaKm2,'km²','2019',landAreaBasis,landDensitySource):null;}),
 pair('Population density (2024 census)',a=>{const row=landDensity(a.id,a.value,d.population.asOf);return row?value(row.peoplePerKm2,'persons/km²',densityDate,'PSA published rounded value using 2019 land masterlist',landDensitySource):null;}),
 pair('Real GDP',a=>econMetric(d,a,'realGdpPhp')),
 pair('Real GDP per capita',a=>econMetric(d,a,'gdpPerCapitaPhp')),
 pair('Agriculture, forestry and fisheries',a=>share(d,a,'agriculture_forestry_fishing')),
 pair('Retail and motor repair',a=>share(d,a,'retail')),
 pair('Accommodation and food service',a=>share(d,a,'accommodation_food')),
 pair('Education sector',a=>share(d,a,'education')),
 pair('Health and social work sector',a=>share(d,a,'health')),
 pair('Average annual family income',a=>social(resources,a,'income')),
 pair('Average annual family expenditure',a=>social(resources,a,'expenditure')),
 pair('Family poverty incidence',a=>social(resources,a,'family-poverty'))
 ];
 return {first,second,rows};
}
function add(parent:HTMLElement,tag:string,text:string){const n=document.createElement(tag);n.textContent=text;parent.append(n);return n;}
/** Attaches to the existing socioeconomic container; use the same area selector
 * for the first column and a compact secondary selector to preserve map context. */
export function mountAreaComparison(parent:HTMLElement,d:AreaDataset,primary:HTMLSelectElement,baseUrl=new URL('./',document.baseURI).href){
 const details=document.createElement('details');parent.append(details);add(details,'summary','Compare two administrative areas');
 const note=add(details,'p','Comparison uses published reporting areas only. Unavailable municipal GDP, household survey or service data are not substituted with provincial figures. GDP sector shares describe economic output, not business counts, school access or health coverage. Combined or uncertain-scope crop and fish totals are not assigned. Dates and units are shown independently.');note.className='muted';
 const second=document.createElement('select');second.setAttribute('aria-label','Compare against statistical area');details.append(second);
 const status=add(details,'p','Loading household reference…');status.className='muted';status.setAttribute('role','status');
 const screen=document.createElement('div');details.append(screen);screen.style.overflowX='auto';
 const nf=new Intl.NumberFormat('en-PH',{maximumFractionDigits:2});let resources:ResourceData|undefined;let disposed=false;
 function render(){
  if(disposed)return;screen.replaceChildren();const result=compareAreas(d,resources,primary.value,second.value);if(!result){add(screen,'p','Choose two distinct available areas.');return;}
  const table=document.createElement('table');const head=table.createTHead().insertRow();
  for(const label of ['Indicator',result.first.name,result.second.name]){const th=document.createElement('th');th.scope='col';th.textContent=label;head.append(th)}
  const body=table.createTBody();for(const row of result.rows){const tr=body.insertRow();const th=document.createElement('th');th.scope='row';th.textContent=row.label;tr.append(th);for(const v of [row.first,row.second]){const cell=tr.insertCell();if(!v){cell.textContent='Unavailable for area';continue}const fmt=v.unit==='PHP'?'₱'+nf.format(v.value):nf.format(v.value)+' '+v.unit;add(cell,'strong',fmt);add(cell,'div',v.date+' · '+v.basis);const link=add(cell,'a','Source');link.setAttribute('href',v.source.url);link.setAttribute('target','_blank');link.setAttribute('rel','noopener noreferrer');link.setAttribute('aria-label',v.source.title+' — '+v.source.release);}}
  screen.append(table);
 }
 function options(){const old=second.value;second.replaceChildren();for(const a of d.population.areas.filter(a=>a.id!==primary.value)){const o=document.createElement('option');o.value=a.id;o.textContent=a.name;second.append(o)}if([...second.options].some(o=>o.value===old))second.value=old;render()}
 primary.addEventListener('change',options);second.addEventListener('change',render);options();
 fetch(new URL('data/resources-social.json',baseUrl)).then(async response=>{if(!response.ok)throw Error('HTTP '+response.status);const data=await response.json();if(data.schemaVersion!==1||!Array.isArray(data.sources)||!Array.isArray(data.scopes)||!Array.isArray(data.series))throw Error('invalid household dataset');if(disposed)return;resources=data;status.textContent='Household reference loaded; exact scope only.';render()}).catch(()=>{if(disposed)return;status.textContent='Household data unavailable; no substitutions.';render()});
 return ()=>{disposed=true;primary.removeEventListener('change',options);second.removeEventListener('change',render);details.remove()};
}
