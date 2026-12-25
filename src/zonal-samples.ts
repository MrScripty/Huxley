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
export function attachZonalSamples(container:HTMLElement){
 const title=document.createElement('h2');title.textContent='Historical tax zonal value samples';container.append(title)
 const info=document.createElement('p');info.className='muted';info.textContent='Official BIR schedule DO 072-2017, effective 23 December 2017. Selected values in PHP/m², for internal revenue administration. Not current market prices, asking prices, title records, legal boundaries, or an assessment of your parcel. Confirm the applicable current schedule and class with BIR; no tax calculation is provided.';container.append(info)
 const select=(label:string,values:readonly string[])=>{const s=document.createElement('select');s.setAttribute('aria-label',label);for(const v of ['',...values]){const o=document.createElement('option');o.value=v;o.textContent=v||'All '+label.toLowerCase();s.append(o)}container.append(s);return s}
 const municipality=select('Municipalities',[...new Set(zones.map(r=>r.municipality))]), classification=select('Classes',[...new Set(zones.map(r=>r.classCode))])
 const rows=document.createElement('div');rows.setAttribute('aria-live','polite');container.append(rows)
 function render(){rows.replaceChildren();const result=filterZonalSamples(municipality.value,classification.value);if(!result.length){rows.textContent='No sample for that combination. This is not a zero value or missing legal schedule.';return}
 for(const r of result){const item=document.createElement('article');item.className='source';const h=document.createElement('strong');h.textContent=r.barangay+', '+r.municipality;const detail=document.createElement('p');detail.textContent=r.locality+' • '+r.classCode+' ('+zonalClasses[r.classCode]+') • ₱'+r.phpPerM2.toLocaleString()+'/m² • source row '+r.row;item.append(h,detail);rows.append(item)}}
 municipality.addEventListener('change',render);classification.addEventListener('change',render);render()
 for(const [label,url] of [['Original RDO 36 ZIP',zonalSource.archive],['Current BIR directory',zonalSource.directory]]){const p=document.createElement('p'),link=document.createElement('a');link.textContent=label;link.href=url;link.target='_blank';link.rel='noopener noreferrer';p.append(link);container.append(p)}
}
