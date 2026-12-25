// Selected numerical entries, not a complete schedule. No workbook or third-party material redistributed.
export const zonalSource={publisher:'Bureau of Internal Revenue / Department of Finance',order:'DO 072-2017, revision 2',effective:'2017-12-23',sheet:'Sheet 3 (DO 72-17',noticeSheet:'NOTICE',noticeRow:10,archive:'https://bir-cdn.bir.gov.ph/local/pdf/RDO%20No.%2036%20-%20Puerto%20Princesa%20City%20Palawan.zip',archiveSha256:'4513883e45ee2fbd5700a158e78ca30cb9e4a5834401687a9b930240a48d91e6',verified:'2026-12-25',directory:'https://www.bir.gov.ph/zonal-values',reuseContext:'Official administrative schedule and numeric facts; see RA 8293 sections 175–176',reuseLaw:'https://lawphil.net/statutes/repacts/ra1997/ra_8293_1997.html'} as const
export type ZonalRow={municipality:string;barangay:string;classCode:'RR'|'CR'|'A1'|'A40';locality:string;phpPerM2:number;row:number}
export const zones:readonly ZonalRow[]=[
 {municipality:'Aborlan',barangay:'Apoc-Apoc',classCode:'RR',locality:'200 m from barangay-road centreline',phpPerM2:380,row:111},
 {municipality:'Aborlan',barangay:'Apoc-Apoc',classCode:'RR',locality:'Interior lots',phpPerM2:230,row:112},
 {municipality:'Aborlan',barangay:'Apoc-Apoc',classCode:'A1',locality:'All lots, irrigated rice land class',phpPerM2:25,row:113},
 {municipality:'El Nido',barangay:'Aberawan',classCode:'CR',locality:'200 m from national-highway centreline',phpPerM2:1000,row:3671},
 {municipality:'El Nido',barangay:'Aberawan',classCode:'RR',locality:'200 m from national-highway centreline',phpPerM2:450,row:3672},
 {municipality:'El Nido',barangay:'Buena Suerte (Poblacion)',classCode:'CR',locality:'Serena St',phpPerM2:17500,row:3764},
 {municipality:'El Nido',barangay:'Buena Suerte (Poblacion)',classCode:'RR',locality:'Serena St',phpPerM2:12500,row:3765},
 {municipality:'El Nido',barangay:'Corong-Corong (Poblacion)',classCode:'CR',locality:'200 m from national-highway centreline',phpPerM2:25000,row:3803},
 {municipality:'El Nido',barangay:'Corong-Corong (Poblacion)',classCode:'RR',locality:'200 m from national-highway centreline',phpPerM2:5000,row:3804},
 {municipality:'Puerto Princesa City',barangay:'Babuyan',classCode:'CR',locality:'200 m from national-highway centreline',phpPerM2:730,row:5070},
 {municipality:'Puerto Princesa City',barangay:'Babuyan',classCode:'RR',locality:'200 m from national-highway centreline',phpPerM2:350,row:5071}
]
export const zonalClasses={RR:'Regular residential',CR:'Regular commercial',A1:'Irrigated rice land',A40:'Resort agricultural class'} as const
export function filterZonalSamples(municipality:string,classification:string){return zones.filter(r=>(!municipality||r.municipality===municipality)&&(!classification||r.classCode===classification))}

// Selected numeric facts from the city assessor’s consultation proposal. No approved schedule or parcel geometry.
export const proposedSmvSource={
 publisher:'Puerto Princesa City, Office of the City Assessor',
 published:'2025-11-13',status:'proposed-not-verified-approved',
 effective:null,checked:'2026-12-25',scope:'Puerto Princesa City only (not Palawan Province)',
 article:'https://puertoprincesa.ph/articles/ipinapanukalang-halaga-ng-mga-ari-ariang-di-natitinag-schedule-of-market-values-sa-lungsod-ng-puerto-princesa-2025/',
 pdf:'https://puertoprincesa.ph/wp-content/uploads/2025/11/PROPOSED-SMV-ENG.pdf',
 assessor:'https://puertoprincesa.ph/office-of-the-city-assessor/',
 reform:'https://lawphil.net/statutes/repacts/ra2024/ra_12001_2024.html',
 reuseContext:'City publication page states its content is public domain unless otherwise noted. Numeric schedule facts transcribed from pages 3–5; no PDF redistributed.'
} as const
export const valuationGap='Current approved schedule, current transaction prices and parcel-level valuations are unavailable in Huxley. The 2017 BIR sample is historical and its present applicability is not verified. The 2025 city proposal is not established as effective.'
type ProposedGroup={label:string;unit:'PHP/m²'|'PHP/ha';page:number;codes:readonly string[];values:readonly number[]}
export const proposedSmvSamples:readonly ProposedGroup[]=[
 {label:'Urban residential land',unit:'PHP/m²',page:3,codes:['R-1','R-2','R-3','R-4','R-5'],values:[15000,9000,6000,3000,2000]},
 {label:'Residential subdivision land',unit:'PHP/m²',page:3,codes:['RS-1','RS-2','RS-3','RS-4','RS-5','RS-6'],values:[24500,17500,10300,6200,4000,2000]},
 {label:'Industrial land',unit:'PHP/m²',page:4,codes:['I-1','I-2','I-3'],values:[15000,6000,3000]},
 {label:'Rural residential land',unit:'PHP/m²',page:4,codes:['RR-1','RR-2','RR-3','RR-4'],values:[1350,710,390,200]},
 {label:'Rural seashore land',unit:'PHP/m²',page:4,codes:['RSL-1','RSL-2'],values:[2600,1300]},
 {label:'Unclassified agricultural land',unit:'PHP/ha',page:5,codes:['A-1','A-2','A-3','A-4','A-5'],values:[4256000,2461000,1052000,531000,268000]},
 {label:'Irrigated rice land',unit:'PHP/ha',page:5,codes:['IRL-1','IRL-2','IRL-3','IRL-4'],values:[1529700,1145400,954700,763000]}
]
export function proposedSmvRows(groupLabel:string){
 const group=proposedSmvSamples.find(g=>g.label===groupLabel)
 return group?group.codes.map((code,i)=>({code,amount:group.values[i],unit:group.unit,page:group.page,scope:proposedSmvSource.scope,status:proposedSmvSource.status})):[]
}
export function attachZonalSamples(container:HTMLElement){
 const title=document.createElement('h2');title.textContent='Historical tax zonal value samples';container.append(title)
 const info=document.createElement('p');info.className='muted';info.textContent='Official BIR schedule DO 072-2017, effective 23 December 2017. Selected values in PHP/m², for internal revenue administration. Not current market prices, asking prices, title records, legal boundaries, or an assessment of your parcel. Confirm the applicable current schedule and class with BIR or the relevant assessor; no tax calculation is provided.';container.append(info)
 const gap=document.createElement('p');gap.className='muted';gap.textContent=valuationGap;container.append(gap)
 const select=(label:string,values:readonly string[])=>{const s=document.createElement('select');s.setAttribute('aria-label',label);for(const v of ['',...values]){const o=document.createElement('option');o.value=v;o.textContent=v||'All '+label.toLowerCase();s.append(o)}container.append(s);return s}
 const municipality=select('Municipalities',[...new Set(zones.map(r=>r.municipality))]), classification=select('Classes',[...new Set(zones.map(r=>r.classCode))])
 const rows=document.createElement('div');rows.setAttribute('aria-live','polite');container.append(rows)
 function render(){rows.replaceChildren();const result=filterZonalSamples(municipality.value,classification.value);if(!result.length){rows.textContent='No sample for that combination. This is not a zero value or missing legal schedule.';return}
 for(const r of result){const item=document.createElement('article');item.className='source';const h=document.createElement('strong');h.textContent=r.barangay+', '+r.municipality;const detail=document.createElement('p');detail.textContent=r.locality+' • '+r.classCode+' ('+zonalClasses[r.classCode]+') • ₱'+r.phpPerM2.toLocaleString()+'/m² • source row '+r.row;item.append(h,detail);rows.append(item)}}
 municipality.addEventListener('change',render);classification.addEventListener('change',render);render()
 const proposedHeading=document.createElement('h3');proposedHeading.textContent='Puerto Princesa 2025 proposed schedule — not approved or effective in Huxley';container.append(proposedHeading)
 const proposedNote=document.createElement('p');proposedNote.className='muted';proposedNote.textContent='Office of the City Assessor proposal, published 13 November 2025. Selected proposed base-unit classes only; no class is assigned to a location or parcel. City scope, not the province or other municipalities. Agricultural amounts are per hectare, not per square metre. These are proposed assessment reference amounts, not observed market sales.';container.append(proposedNote)
 const category=document.createElement('select');category.setAttribute('aria-label','Proposed 2025 property class');for(const g of proposedSmvSamples){const option=document.createElement('option');option.value=g.label;option.textContent=g.label;category.append(option)}container.append(category)
 const proposedRows=document.createElement('div');proposedRows.setAttribute('aria-live','polite');container.append(proposedRows)
 const renderProposals=()=>{proposedRows.replaceChildren();for(const value of proposedSmvRows(category.value)){const item=document.createElement('article');item.className='source';const text=document.createElement('p');text.textContent=value.code+' • '+value.amount.toLocaleString()+' '+value.unit+' • proposed only • PDF p. '+value.page;item.append(text);proposedRows.append(item)}};category.addEventListener('change',renderProposals);renderProposals()
 for(const [label,url] of [['Original RDO 36 ZIP',zonalSource.archive],['BIR zonal value directory',zonalSource.directory],['City assessor proposal (2025)',proposedSmvSource.article],['Proposal PDF — not approved schedule',proposedSmvSource.pdf],['Office of the City Assessor',proposedSmvSource.assessor],['Valuation reform — RA 12001 §§16, 29',proposedSmvSource.reform]]){const p=document.createElement('p'),link=document.createElement('a');link.textContent=label;link.href=url;link.target='_blank';link.rel='noopener noreferrer';p.append(link);container.append(p)}
}
