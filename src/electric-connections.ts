// Government annual report numerical facts; aggregate at cooperative/region level only.
export const electrificationSource={publisher:'National Electrification Administration (Philippines)',title:'2024 Annual Report, Status of Energization',referenceDate:'2024-12-31',printedPage:56,pdfPage:57,url:'https://nea.gov.ph/wp-content/uploads/2025/09/NEA-2024-Annual-Report_compressed-2.pdf#page=57'} as const
export const electricConnections=[
 {name:'Palawan Electric Cooperative',potential:292113,served:215892,unserved:76221,publishedPercent:74},
 {name:'Busuanga Electric Cooperative',potential:35733,served:30920,unserved:4813,publishedPercent:87},
 {name:'MIMAROPA regional subtotal (NEA reporting)',potential:892558,served:779876,unserved:112682,publishedPercent:87}
] as const
export function connectionPercent(served:number,potential:number){if(!Number.isInteger(served)||!Number.isInteger(potential)||served<0||potential<=0||served>potential)return null;return 100*served/potential}
export function attachElectricConnections(container:HTMLElement){
 const h=document.createElement('h2');h.textContent='Electricity connections • historical';container.append(h)
 const note=document.createElement('p');note.className='muted';note.textContent='NEA report as of 31 December 2024. Cooperative service-area estimates of adjusted potential and served consumer connections, not census households. They are not parcel-level or current availability, outage frequency, outage duration, uptime or grid reliability.';container.append(note)
 for(const c of electricConnections){const card=document.createElement('article');card.className='source';const title=document.createElement('strong');title.textContent=c.name;const headline=document.createElement('p');headline.textContent=c.publishedPercent+'% served (published rounded)';const detail=document.createElement('p');detail.textContent=c.served.toLocaleString()+' served / '+c.potential.toLocaleString()+' adjusted potential • '+c.unserved.toLocaleString()+' unserved';const bar=document.createElement('progress');bar.max=100;bar.value=connectionPercent(c.served,c.potential)!;bar.setAttribute('aria-label',c.name+' proportion of adjusted potential connections served');card.append(title,headline,detail,bar);container.append(card)}
 const missing=document.createElement('p');missing.className='muted';missing.textContent='No validated comparable Palawan-wide SAIDI/SAIFI time series or provider-authorized telecom and utility uptime feed integrated. A served connection does not establish continuous service.';container.append(missing)
 const a=document.createElement('a');a.href=electrificationSource.url;a.target='_blank';a.rel='noopener noreferrer';a.textContent='NEA 2024 Annual Report • Status of Energization';container.append(a)
}
