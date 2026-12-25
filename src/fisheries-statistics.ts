// PSA historical statistical facts, independently read from the source infographic.
export const fisheriesSource={publisher:'Philippine Statistics Authority',reference:'2026-IG-038',released:'2026-03-24',geography:'Palawan province including Puerto Princesa City',license:'CC BY 4.0',url:'https://rssomimaropa.psa.gov.ph/infographics/2025-fish-situation-report',pdf:'https://rssomimaropa.psa.gov.ph/system/files/infographics/2026-IG-038%202025%20Fisheries.pdf'} as const
export type FishYear=2024|2025
export const totals={2024:409683.17,2025:415116.28} as const
export const situation2025={valuePHP:16350000000,regionalVolumePct:91.5,nationalVolumePct:10.5} as const
export const subsectors=[
 {name:'Aquaculture',2024:286388.90,2025:282868.39},
 {name:'Commercial',2024:16380.92,2025:19659.59},
 {name:'Inland municipal',2024:48.99,2025:28.66},
 {name:'Marine municipal',2024:106864.36,2025:112559.64}
] as const
// Selected reported major harvested species/groups, not abundance or stock estimates.
export const majorProduction2025=[
 {name:'Seaweed',tonnes:279989.34},{name:'Indian mackerel',tonnes:11859.45},{name:'Roundscad',tonnes:8963.64},{name:'Frigate tuna',tonnes:8036.39},{name:'Slipmouth',tonnes:7697.26},{name:'Big-eyed scad',tonnes:6730.15},{name:'Cavalla',tonnes:6323.89},{name:'Crevalle',tonnes:5141.55},{name:'Threadfin bream',tonnes:4740.14},{name:'Caesio',tonnes:4020.08},{name:'Squid',tonnes:3554.36},{name:'Snapper',tonnes:3387.61}
] as const
export function percentChange(prior:number,current:number){return prior>0?(current-prior)/prior*100:null}
export function fisheriesShares(year:FishYear){return subsectors.map(row=>({name:row.name,tonnes:row[year],share:row[year]/totals[year],changePct:percentChange(row[2024],row[2025])}))}
export function attachFisheriesStatistics(container:HTMLElement){
 const h=document.createElement('h2');h.textContent='Fisheries production';container.append(h)
 const note=document.createElement('p');note.className='muted';note.textContent='PSA 2025 annual fish situation report (24 March 2026), Palawan including Puerto Princesa City. Annual estimated harvest/production, not live fishing activity, stock abundance, location, price or profit.';container.append(note)
 const selection=document.createElement('select');selection.setAttribute('aria-label','Fisheries year');for(const y of [2025,2024]){const o=document.createElement('option');o.value=String(y);o.textContent=String(y);selection.append(o)}container.append(selection)
 const summary=document.createElement('div');container.append(summary)
 function row(name:string,value:number,denominator:number,extra=''){const item=document.createElement('article');item.className='source';const title=document.createElement('strong');title.textContent=name;const detail=document.createElement('p');detail.textContent=value.toLocaleString(undefined,{maximumFractionDigits:2})+' metric tonnes'+extra;const bar=document.createElement('progress');bar.max=1;bar.value=value/denominator;bar.setAttribute('aria-label',name+' fraction of total annual production');item.append(title,detail,bar);summary.append(item)}
 function render(){summary.replaceChildren();const year=Number(selection.value) as FishYear;const total=document.createElement('p');total.textContent='Annual total: '+totals[year].toLocaleString()+' metric tonnes. '+(year===2025?'1.33% above 2024; reported production value ₱16.35B; 91.5% of regional and 10.5% of national production volume.':'See 2025 to compare changes.');summary.append(total)
 for(const r of fisheriesShares(year))row(r.name,r.tonnes,totals[year],year===2025&&r.changePct!==null?' • '+r.changePct.toFixed(1)+'% vs 2024':'');
 if(year===2025){const sh=document.createElement('h3');sh.textContent='Reported major harvested species and groups';summary.append(sh);for(const r of majorProduction2025)row(r.name,r.tonnes,totals[year])}}
 selection.addEventListener('change',render);render()
 const a=document.createElement('a');a.href=fisheriesSource.url;a.target='_blank';a.rel='noopener noreferrer';a.textContent='PSA 2026-IG-038 • CC BY 4.0';container.append(a)
}
