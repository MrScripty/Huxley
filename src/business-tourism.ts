// Historical tourism counts from PSA Countryside in Figures, table 2.12, underlying source DOT.
// Operating establishment counts from PSA 2023 List of Establishments, 2025-SR-58.
export const businessSources={tourism:{publisher:'PSA / Department of Tourism',title:'Countryside in Figures, Table 2.12',url:'https://rssomimaropa.psa.gov.ph/system/files/publication/2025%20CIF%20-%20Palawan.pdf#page=109',period:'2021–2023',scope:'Palawan reporting area (table does not specify separate Puerto Princesa status)',license:'PSA website CC BY 4.0 unless otherwise indicated'},establishments:{publisher:'PSA',ref:'2025-SR-58',released:'2025-06-26',url:'https://rssomimaropa.psa.gov.ph/content/highlights-2023-updating-list-establishments-mimaropa-region-final-results',period:'2023',license:'CC BY 4.0'}} as const
export type TourismYear=2021|2022|2023
const foreignRows=[["China",43,3151,14906],["Hong Kong",0,593,1867],["Indonesia",0,961,2335],["Japan",0,1026,3886],["Malaysia",0,1060,2200],["Singapore",2,1240,2552],["South Korea",4,2011,7224],["Taiwan",0,665,5499],["Thailand",0,606,2173],["Saudi Arabia",1,695,1555],["Canada",5,4261,14757],["US",103,16601,50785],["France",30,6606,37071],["Germany",21,4606,29116],["Italy",0,1934,10085],["Switzerland",2,1714,7725],["UK",0,7379,29637],["Australia",10,4314,19407],["Others",10646,94935,329003]] as const
export const domesticArrivals={2021:50008,2022:624711,2023:945210} as const
export function foreignArrivals(year:TourismYear){return foreignRows.map(row=>({nationality:row[0],count:row[year-2020] as number})).sort((a,b)=>b.count-a.count)}
export function arrivalSummary(year:TourismYear){const foreign=foreignArrivals(year).reduce((sum,row)=>sum+row.count,0);return {domestic:domesticArrivals[year],foreign,total:domesticArrivals[year]+foreign}}
export const establishments=[
 {area:'MIMAROPA region',establishments:27043,employment:124175},
 {area:'Palawan Province (excludes Puerto Princesa)',establishments:2832,employment:19388},
 {area:'Puerto Princesa City',establishments:1856,employment:18508}
] as const
export function attachBusinessTourism(container:HTMLElement){
 const h=document.createElement('h2');h.textContent='Tourism & operating establishments';container.append(h)
 const info=document.createElement('p');info.className='muted';info.textContent='Historical recorded visitor arrivals and operating-establishment totals. Arrivals may include repeat visitors; not accommodation occupancy, spending or economic profit. Tourism table says Palawan without separately defining city coverage. Establishment records use the separate province and city reporting units.';container.append(info)
 const selector=document.createElement('select');selector.setAttribute('aria-label','Tourism year');for(const y of [2023,2022,2021]){const o=document.createElement('option');o.value=String(y);o.textContent=String(y);selector.append(o)}container.append(selector)
 const panel=document.createElement('div');container.append(panel)
 function appendRow(parent:HTMLElement,title:string,detail:string,share?:number){const row=document.createElement('article');row.className='source';const name=document.createElement('strong');name.textContent=title;const p=document.createElement('p');p.textContent=detail;row.append(name,p);if(share!==undefined){const bar=document.createElement('progress');bar.max=1;bar.value=share;bar.setAttribute('aria-label',title+' share of foreign arrivals');row.append(bar)}parent.append(row)}
 function render(){panel.replaceChildren();const y=Number(selector.value) as TourismYear;const sum=arrivalSummary(y);appendRow(panel,'Domestic arrivals',sum.domestic.toLocaleString());appendRow(panel,'Foreign arrivals (sum of published rows)',sum.foreign.toLocaleString());const subtitle=document.createElement('h3');subtitle.textContent='Foreign visitor nationality groups';panel.append(subtitle);for(const row of foreignArrivals(y))appendRow(panel,row.nationality,row.count.toLocaleString(),sum.foreign?row.count/sum.foreign:0)}
 selector.addEventListener('change',render);render()
 const heading=document.createElement('h3');heading.textContent='Operating establishments • 2023';container.append(heading);for(const row of establishments)appendRow(container,row.area,row.establishments.toLocaleString()+' establishments • '+row.employment.toLocaleString()+' recorded employees')
 for(const [title,url] of [['Tourism source • Table 2.12 (pp. 109–110)',businessSources.tourism.url],['Establishment source • 2025-SR-58',businessSources.establishments.url]]){const p=document.createElement('p'),a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.textContent=title;p.append(a);container.append(p)}
}
