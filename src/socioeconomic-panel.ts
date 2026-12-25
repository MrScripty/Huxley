type Source={id:string;title:string;url:string;release:string;license:string;provider:string};
type Population={id:string;name:string;level:string;value:number;sourceId:string};
type Share={label:string;sharePercent:number;sourceId:string};
type Economy={id:string;realGdpPhp:number;growthPercent:number;gdpPerCapitaPhp:number;gdpSourceId:string;perCapitaSourceId:string;majorSectorShares:Share[];industryShares:Share[]};
type Dataset={schemaVersion:number;geographicNote:string;population:{asOf:string;areas:Population[]};economy:{year?:number;areas:Economy[]};sources:Source[]};
const n=(v:number)=>new Intl.NumberFormat('en-PH').format(v);
export async function mountSocioeconomic(container:HTMLElement) {
 const h=document.createElement('h2');h.textContent='Population & economic activity';container.append(h);
 const status=document.createElement('p');status.className='muted';status.textContent='Loading dated official statistics…';container.append(status);
 try{
  const response=await fetch(new URL('data/socioeconomic.json',document.baseURI));if(!response.ok)throw Error('HTTP '+response.status);
  const d:Dataset=await response.json();if(d.schemaVersion!==1||!Array.isArray(d.population?.areas)||!Array.isArray(d.economy?.areas))throw Error('Unsupported dataset');
  status.textContent=d.geographicNote;
  const selector=document.createElement('select');selector.setAttribute('aria-label','Official statistical area');selector.style.width='100%';for(const a of d.population.areas){const option=document.createElement('option');option.value=a.id;option.textContent=a.name;selector.append(option);}container.append(selector);
  const summary=document.createElement('div');summary.className='callout';const citations=document.createElement('div');container.append(summary,citations);
  function update(){
   const area=d.population.areas.find(a=>a.id===selector.value);if(!area)return;
   const e=d.economy.areas.find(a=>a.id===area.id);const lines=[area.name,`Population: ${n(area.value)} (${d.population.asOf})`];
   const ids=new Set([area.sourceId]);
   if(e){lines.push(`2025 real GDP: ₱${n(e.realGdpPhp)}`,`Real GDP growth: ${e.growthPercent}%`,`Real GDP per capita: ₱${n(e.gdpPerCapitaPhp)}`,...e.majorSectorShares.map(x=>x.label+': '+x.sharePercent+'%'));ids.add(e.gdpSourceId);ids.add(e.perCapitaSourceId);e.majorSectorShares.forEach(x=>ids.add(x.sourceId));}else lines.push('Municipal GDP not available. Province figures are not downscaled.');
   summary.textContent=lines.join('\n');citations.replaceChildren();
   for(const id of ids){const src=d.sources.find(s=>s.id===id);if(!src)continue;const row=document.createElement('div');row.className='source';const a=document.createElement('a');a.textContent=src.title;a.href=src.url;a.target='_blank';a.rel='noopener noreferrer';row.append(a);const p=document.createElement('p');p.textContent=src.provider+' · '+src.release+' · '+src.license;row.append(p);citations.append(row);}
  }
  selector.addEventListener('change',update);update();
 }catch(e){status.textContent='Official statistics unavailable: '+String(e);}
}
