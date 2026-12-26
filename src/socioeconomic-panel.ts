import {mountHouseholdAccess} from './household-access.ts';
import {applyPendingAdministrativeSelection} from './administrative-selection.ts';
import {mountResidentWorkforce} from './resident-workforce.ts';
import {mountAreaComparison,type AreaDataset} from './area-comparison.ts';
type Source={id:string;title:string;url:string;release:string;license:string;provider:string;locator?:string};
type Population={id:string;name:string;level:string;value:number;sourceId:string};
type Share={id:string;label:string;sharePercent:number;sourceId:string};
type Economy={id:string;realGdpPhp:number;growthPercent:number;gdpPerCapitaPhp:number;gdpSourceId:string;perCapitaSourceId:string;majorSectorShares:Share[];industryShares:Share[]};
type Dataset={schemaVersion:number;geographicNote:string;population:{asOf:string;areas:Population[]};economy:{year?:number;priceBasis?:string;currency?:string;areas:Economy[]};sources:Source[]};
export type AreaDisplay={lines:string[];industryLines:string[];sources:Source[]};
const n=(v:number)=>new Intl.NumberFormat('en-PH').format(v);
const valid=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v);
const unit=(v:unknown)=>typeof v==='string'&&v.trim()?v:'Unspecified';
function shareLine(x:Share){return x.label+': '+(valid(x.sharePercent)&&x.sharePercent>=0&&x.sharePercent<=100?x.sharePercent+'% of real GDP':'Unavailable');}
/** Keep GDP geography and prices separate from census counts; never synthesize per-capita. */
export function describeStatisticalArea(d:Dataset,id:string):AreaDisplay|null {
 const area=d.population.areas.find(a=>a.id===id);if(!area)return null;
 const e=d.economy.areas.find(a=>a.id===area.id);
 const geo=area.level==='province'?'Official province, excluding Puerto Princesa; includes other islands':area.level==='highly-urbanized-city'?'Separate highly urbanized city':area.level==='municipality'?'Administrative municipality, not a town-center or island total':unit(area.level);
 const lines=[area.name,geo,`Population: ${valid(area.value)&&area.value>=0?n(area.value):'Unavailable'} (${unit(d.population.asOf)})`];
 const ids=new Set([area.sourceId]);
 let industryLines:string[]=[];
 if(e){
   const period=valid(d.economy.year)?String(d.economy.year):'Year not specified';
   const basis=unit(d.economy.priceBasis);
   const curr=d.economy.currency==='PHP'?'₱':'';
   const priced=(v:number)=>valid(v)&&v>=0?curr+n(v):'Unavailable';
   lines.push(`${period} real GDP: ${priced(e.realGdpPhp)} (${basis})`,
    `Real GDP growth (${period}): ${valid(e.growthPercent)?e.growthPercent+'%':'Unavailable'}`,
    `Official real GDP per capita: ${priced(e.gdpPerCapitaPhp)} (${basis})`,
    'Per-capita figures use PSA population projections, not the census count above.',
    'Major sector shares (independently rounded):',...e.majorSectorShares.map(shareLine));
   ids.add(e.gdpSourceId);ids.add(e.perCapitaSourceId);e.majorSectorShares.forEach(x=>ids.add(x.sourceId));
   if(Array.isArray(e.industryShares)){
    industryLines=e.industryShares.map(shareLine);
    e.industryShares.forEach(x=>ids.add(x.sourceId));
   }
 }else lines.push('Municipal GDP not available. Province figures are not downscaled.');
 const sources=[...ids].flatMap(id=>{const s=d.sources.find(s=>s.id===id);return s?[s]:[]});
 return {lines,industryLines,sources};
}
export async function mountSocioeconomic(container:HTMLElement) {
 const h=document.createElement('h2');h.textContent='Population & economic activity';container.append(h);
 const status=document.createElement('p');status.className='muted';status.setAttribute('role','status');status.textContent='Loading dated official statistics…';container.append(status);
 try{
  const response=await fetch(new URL('data/socioeconomic.json',document.baseURI));if(!response.ok)throw Error('HTTP '+response.status);
  const d:Dataset=await response.json();if(d.schemaVersion!==1||!Array.isArray(d.population?.areas)||!Array.isArray(d.economy?.areas)||!Array.isArray(d.sources))throw Error('Unsupported dataset');
  status.textContent=d.geographicNote;
  const selector=document.createElement('select');selector.setAttribute('aria-label','Official statistical area');selector.style.width='100%';const placeholder=document.createElement('option');placeholder.value='';placeholder.textContent='No matched map area — choose reporting area';selector.append(placeholder);for(const a of d.population.areas){const option=document.createElement('option');option.value=a.id;option.textContent=a.name;selector.append(option);}container.append(selector);selector.value='palawan-province';
  const summary=document.createElement('div');summary.className='callout';summary.setAttribute('aria-live','polite');
  const breakdown=document.createElement('details');const caption=document.createElement('summary');caption.textContent='Detailed industry shares of real GDP';const breakdownText=document.createElement('div');breakdown.append(caption,breakdownText);
  const citations=document.createElement('div');container.append(summary,breakdown,citations);
  function update(){
   const display=describeStatisticalArea(d,selector.value);if(!display){summary.textContent='No matching administrative reporting area for selected map point. Choose a reporting area manually.';breakdown.hidden=true;breakdown.open=false;breakdownText.replaceChildren();citations.replaceChildren();return;}
   summary.textContent=display.lines.join('\n');breakdown.hidden=display.industryLines.length===0;breakdown.open=false;
   breakdownText.replaceChildren();for(const line of display.industryLines){const row=document.createElement('p');row.textContent=line;breakdownText.append(row);}
   citations.replaceChildren();
   for(const src of display.sources){const row=document.createElement('div');row.className='source';const a=document.createElement('a');a.textContent=src.title;if(/^https:\/\//.test(src.url)){a.href=src.url;a.target='_blank';a.rel='noopener noreferrer';}row.append(a);const p=document.createElement('p');p.textContent=[src.provider,src.release,src.locator,src.license].filter(Boolean).join(' · ');row.append(p);citations.append(row);}
  }
  selector.addEventListener('change',update);update();applyPendingAdministrativeSelection(container);
  if(typeof d.economy.year==='number'&&typeof d.economy.currency==='string'&&typeof d.economy.priceBasis==='string')mountAreaComparison(container,d as AreaDataset,selector);mountResidentWorkforce(container,selector);mountHouseholdAccess(container,selector,d.population.areas,d.population.asOf);
 }catch(e){status.textContent='Official statistics unavailable: '+String(e);}
}
