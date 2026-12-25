export type Scope = {id:string;label:string;geography:string};
export type Source = {id:string; title:string; url:string; release:string; locator:string; attribution:string; license:string};
export type Series = {id:string;label:string;unit:string;scopeId:string;sourceId:string;values:Record<string,number>;status?:string};
export type ResourceData = {schemaVersion:number;scopes:Scope[];sources:Source[];series:Series[]};
export type SourceRef = Source;
type Metric = {label:string; value:number|null;unit:string;scope:string;year:string;sources:SourceRef[];limitation:string};
export type OpportunityReport = {year:string;groups:{title:string;metrics:Metric[]}[]};
export const comparisonYears=['2025','2024','2023','2022'] as const;
const scope=(d:ResourceData,id:string)=>d.scopes.find(s=>s.id===id)?.label??'Unverified reporting scope';
function get(d:ResourceData,id:string,year:string):{series:Series;value:number;source:Source}|null {
 const s=d.series.find(s=>s.id===id);
 if(!s||typeof s.values?.[year]!=='number'||!Number.isFinite(s.values[year])||s.values[year]<0)return null;
 const source=d.sources.find(x=>x.id===s.sourceId);
 if(!source||!d.scopes.some(x=>x.id===s.scopeId))return null;
 return {series:s,value:s.values[year],source};
}
function metric(d:ResourceData,id:string,year:string,limitation:string):Metric {
 const s=d.series.find(s=>s.id===id);
 const g=get(d,id,year);
 return {label:s?.label??id,value:g?.value??null,scope:s?scope(d,s.scopeId):'Unverified reporting scope',year,unit:s?.unit??'',sources:g?[g.source]:[],limitation};
}
/** Only agricultural volume/harvest area for same crop, same source scope,
 * source report and year. Never convert geography or impute missing values. */
export function harvestYield(d:ResourceData, crop:'palay'|'corn'|'coconut'|'banana',year:string):Metric {
 const numerator=get(d,crop+'-production',year), denominator=get(d,crop+'-harvested',year);
 const base={label:crop[0].toUpperCase()+crop.slice(1)+' yield (calculated)',year,unit:'metric tons per harvested hectare',scope:numerator?scope(d,numerator.series.scopeId):'Unverified reporting scope',limitation:'Annual production divided by annual harvested hectares; harvested area can include repeated cropping. Not productivity of a particular parcel or proof of achievable returns.'};
 if(!numerator||!denominator||denominator.value<=0||numerator.series.scopeId!==denominator.series.scopeId||numerator.series.unit!=='metric tons'||denominator.series.unit!=='hectares'||numerator.series.sourceId!==denominator.series.sourceId)return {...base,value:null,sources:[]};
 return {...base,value:numerator.value/denominator.value,sources:[numerator.source]};
}
export function buildOpportunityReport(d:ResourceData,year:string):OpportunityReport {
 const prodLimit='Annual published production; not inventory, demand, profit, or a geospatial allocation.';
 const familyLimit='Annual survey mean; not household or individual income, market spending or business revenue. 2025 estimates may be revised.';
 const povertyLimit='Survey estimate of families/people under poverty threshold; not individual or neighborhood inference.';
 const fishLimit='Combined Palawan including Puerto Princesa; annual release-specific production, not inventory or demand. Seaweed included in total.';
 const groups=[
 {title:'Food and agricultural supply',metrics:[
 ...(['palay','corn','coconut','banana'] as const).flatMap(c=>[metric(d,c+'-production',year,prodLimit),harvestYield(d,c,year)]),
 metric(d,'hog',year,prodLimit+' Liveweight, not retail meat.'),metric(d,'chicken',year,prodLimit),metric(d,'chicken-eggs',year,prodLimit)]},
 {title:'Marine and aquaculture production',metrics:['fish-total','aquaculture','fish-commercial','inland-municipal','marine-municipal','seaweed'].map(id=>metric(d,id,year,fishLimit))},
 {title:'Household context: two separate official reporting areas',metrics:['palawan-province','puerto-princesa'].flatMap(id=>[
 metric(d,id+'-income',year,familyLimit),metric(d,id+'-expenditure',year,familyLimit),metric(d,id+'-family-poverty',year,povertyLimit),metric(d,id+'-population-poverty',year,povertyLimit)])}
 ];
 return {year,groups};
}
function text(parent:HTMLElement,tag:string,value:string,className?:string){
 const node=document.createElement(tag);node.textContent=value;if(className)node.className=className;parent.append(node);return node;
}
export function mountOpportunityContext(container:HTMLElement,baseUrl=new URL('./',document.baseURI).href):()=>void{
 const section=document.createElement('section');
 text(section,'h2','Resources & market context');
 text(section,'p','Explore dated public production and household statistics. This does not rank investment opportunities or estimate local business demand.','muted');
 const select=document.createElement('select');select.setAttribute('aria-label','Reference year for resource and household indicators');
 for(const year of comparisonYears){const option=document.createElement('option');option.value=year;option.textContent=year;select.append(option);}
 section.append(select);
 const status=text(section,'p','Loading source-attributed statistics…','muted');status.setAttribute('role','status');
 const results=document.createElement('div');section.append(results);
 text(section,'p','No municipal GDP, per-resident POI ratio, property market value or inferred market demand: data geography or denominator does not match. Nearby map counts are incomplete samples, not business census totals.','muted');
 container.append(section);
 const abort=new AbortController();let loaded:ResourceData|null=null;
 const render=()=>{
  if(!loaded)return;
  results.replaceChildren();
  const report=buildOpportunityReport(loaded,select.value);
  for(const group of report.groups){
   const details=document.createElement('details'), summary=document.createElement('summary');
   summary.textContent=group.title;details.append(summary);
   for(const m of group.metrics){
    const card=document.createElement('article');card.className='source';
    text(card,'strong',m.label); text(card,'p',m.value===null?'Unavailable for '+m.year:m.value.toLocaleString(undefined,{maximumFractionDigits: m.unit==='metric tons per harvested hectare'?2:2})+' '+m.unit);
    text(card,'p',m.scope+' · '+m.year,'muted');text(card,'p',m.limitation,'muted');
    for(const s of m.sources){
     if(!/^https:\/\//.test(s.url))continue;
     const link=document.createElement('a');link.href=s.url;link.target='_blank';link.rel='noopener noreferrer';link.textContent=s.attribution+' · '+s.release+' · '+s.locator;card.append(link);
    }
    details.append(card);
   }
   results.append(details);
  }
  status.textContent='Official published estimates · '+report.year+' · reporting geography varies by series.';
 };
 select.addEventListener('change',render);
 fetch(new URL('data/resources-social.json',baseUrl),{signal:abort.signal}).then(r=>{if(!r.ok)throw Error('Resource statistics file unavailable');return r.json();}).then(d=>{
  if(!d||d.schemaVersion!==1||!Array.isArray(d.series)||!Array.isArray(d.scopes)||!Array.isArray(d.sources))throw Error('Unsupported resource data format');
  if(abort.signal.aborted)return;loaded=d;render();
 }).catch(()=>{if(!abort.signal.aborted)status.textContent='Resource and market statistics unavailable.';});
 return ()=>{abort.abort();section.remove();};
}
