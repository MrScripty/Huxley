// Published numeric facts, not a direct extraction from the TourLISTA database.
export const tourlistaAnnual=[
 {year:2024,total:1973306,domestic:null,foreign:null},
 {year:2025,total:2126434,domestic:1098833,foreign:1027601}
] as const;
export const tourlistaPartial={year:2026,period:'January–June',total:1084648,domestic:497197,foreign:587451} as const;
export const tourlistaDestinations=[
 {place:'Puerto Princesa City',annual2025:821504,janJun2026:403306},
 {place:'El Nido',annual2025:642385,janJun2026:345801},
 {place:'Coron',annual2025:336304,janJun2026:149962},
 {place:'San Vicente',annual2025:97096,janJun2026:64292},
 {place:'Linapacan',annual2025:51926,janJun2026:25386},
 {place:'Narra',annual2025:30177,janJun2026:14341}
] as const;
export const tourlistaLinks=[
 {label:'2024–25 figures • PTPDO via Palawan News, Apr 8 2026',url:'https://palawan-news.com/palawan-welcomes-over-2-1-million-tourists-in-2025/'},
 {label:'Jan–Jun 2026 figures • tourism office via Palawan News, Jul 21 2026',url:'https://palawan-news.com/palawan-logs-1-08-million-tourist-arrivals-in-first-half-of-2026/'},
 {label:'City-inclusive scope • PPDO via Palawan News, Oct 22 2026',url:'https://palawan-news.com/palawan-accommodation-food-services-grow-13-amid-tourism-concerns/'},
 {label:'Rounded 2025 total corroboration • PIA, Oct 19 2026',url:'https://pia.gov.ph/news/luzon/mimaropa/palawan-travel-trade-expo-to-turn-tourism-growth-into-local-business-opportunities/'},
 {label:'Official TourLISTA use • PSA RSC Resolution 2023-11',url:'https://rssomimaropa.psa.gov.ph/system/files/attachment-dir/RSC%20Resolution%20No.%202023-11.pdf'},
 {label:'TourLISTA official system • access request for reports',url:'https://www.tourlista.dostmimaropa.ph/'}
] as const;
export const tourlistaScope='Combined Palawan tourism reporting area, including Puerto Princesa City. Overnight guest arrival records from DOT-accredited accommodation reporting; excludes same-day visitors and is not a unique-person count.';
export const tourlistaLimitations='Exact figures are attributed to the provincial tourism office by dated reporting, not independently downloaded from TourLISTA. PIA separately corroborates the rounded 2025 total (2.13 million). Selected destinations are not a complete list. Jan–Jun 2026 is a partial period, not annualized and not used for annual growth. The older 2021–23 tourism series below has uncertain city coverage; do not join these series or infer spending, GDP or profitability.';
export function tourlistaAnnualGrowth(){return (tourlistaAnnual[1].total/tourlistaAnnual[0].total-1)*100;}
const number=(n:number)=>n.toLocaleString('en-PH');
export function appendTourlista(container:HTMLElement,doc:Document=container.ownerDocument){
 const section=doc.createElement('section');section.id='tourlista-history';
 const title=doc.createElement('h3');title.textContent='Recent overnight demand • 2024–26';section.append(title);
 const scope=doc.createElement('p');scope.className='muted';scope.textContent=tourlistaScope;section.append(scope);
 const annual=doc.createElement('p');annual.dataset.period='annual';annual.textContent='2024: '+number(tourlistaAnnual[0].total)+' • 2025: '+number(tourlistaAnnual[1].total)+' • annual change: +'+tourlistaAnnualGrowth().toFixed(2)+'%';section.append(annual);
 const partial=doc.createElement('p');partial.dataset.period='partial';partial.textContent='January–June 2026: '+number(tourlistaPartial.total)+' arrivals (partial year)';section.append(partial);
 const details=doc.createElement('details');const summary=doc.createElement('summary');summary.textContent='Selected destinations and arrival mix';details.append(summary);
 const note=doc.createElement('p');note.textContent='2025 domestic '+number(tourlistaAnnual[1].domestic)+' / foreign '+number(tourlistaAnnual[1].foreign)+'; Jan–Jun 2026 domestic '+number(tourlistaPartial.domestic)+' / foreign '+number(tourlistaPartial.foreign)+'.';details.append(note);
 const scroller=doc.createElement('div');scroller.style.overflowX='auto';const table=doc.createElement('table');table.setAttribute('aria-label','Selected overnight arrival records by destination and period');
 const header=table.createTHead().insertRow();for(const heading of ['Destination','2025 full year','Jan–Jun 2026']){const th=doc.createElement('th');th.scope='col';th.textContent=heading;header.append(th);}
 const body=table.createTBody();for(const record of tourlistaDestinations){const row=body.insertRow();const th=doc.createElement('th');th.scope='row';th.textContent=record.place;row.append(th);row.insertCell().textContent=number(record.annual2025);row.insertCell().textContent=number(record.janJun2026);}
 scroller.append(table);details.append(scroller);section.append(details);
 const limitations=doc.createElement('p');limitations.className='muted';limitations.textContent=tourlistaLimitations;section.append(limitations);
 const sources=doc.createElement('details');const sourceSummary=doc.createElement('summary');sourceSummary.textContent='Recent tourism data sources';sources.append(sourceSummary);for(const link of tourlistaLinks){const p=doc.createElement('p'),a=doc.createElement('a');a.href=link.url;a.textContent=link.label;a.target='_blank';a.rel='noopener noreferrer';p.append(a);sources.append(p);}section.append(sources);
 container.append(section);
}
