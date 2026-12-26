// PSA 2024 POPCEN Table A, published 2026-08-05; 2019 LMB-DENR land masterlist.
export const landDensitySource={
 id:'popcen-density-2024',title:'PSA 2024 POPCEN population density — Table A',url:'https://rssomimaropa.psa.gov.ph/system/files/attachment-dir/SR%202026-060%20Statistical%20Table.pdf',release:'2026-08-05',license:'CC BY 4.0 (PSA, unless otherwise stated)',provider:'Philippine Statistics Authority / LMB-DENR',locator:'Table A, pp. 1–2',
} as const;
export const landAreaBasis='2019 LMB-DENR masterlist; includes uncontested, contested, gaps and overlaps; not measured parcel geometry';
export const densityDate='2024-07-01';
const rows=[
 ['palawan-province',968795,13511.74,72],['puerto-princesa',316384,2048.27,154],
 ['aborlan',39972,642.85,62],['agutaya',13351,31.41,425],['araceli',14554,177.64,82],
 ['balabac',42662,558.45,76],['bataraza',87384,905.16,97],['brooke-s-point',76715,1157.47,66],
 ['busuanga',26974,367.96,73],['cagayancillo',7164,25.42,282],['coron',69439,599.96,116],
 ['culion',23985,445.87,54],['cuyo',24702,27.46,900],['dumaran',23795,534.97,44],
 ['el-nido',51367,591.14,87],['kalayaan',406,0.88,461],['linapacan',16782,166.59,101],
 ['magsaysay',13273,48.85,272],['narra',80572,839.49,96],['quezon',68532,937.60,73],
 ['rizal',59040,1655.86,36],['roxas',69729,1150.29,61],['san-vicente',33768,634.13,53],
 ['sofronio-espanola',39371,514.50,77],['taytay',85258,1497.79,57],
] as const;
export function landDensity(id:string,exactPopulation:number,populationDate:string){
 const row=rows.find(row=>row[0]===id);
 if(!row||row[1]!==exactPopulation||populationDate!==densityDate)return null;
 return {areaKm2:row[2],peoplePerKm2:row[3]};
}
export const recentPalaySource={name:'PSA July–September 2026 Palay Situation, final results',url:'https://rssomimaropa.psa.gov.ph/system/files/attachment-dir/3rd%20Quarter%20Palay%20Situation_MIMAROPA%20Region.pdf',release:'2026-12-14',period:'2026 Q3',license:'CC BY 4.0 (PSA, unless otherwise stated)',locator:'Figures 1, 3, 5 (pp. 1, 3, 4)'} as const;
// Preserve combined-area scope separately. Figures rounded by publisher.
export const recentPalayRows=[
 {id:'palawan-province',area:'Palawan province (excludes PPC)',productionTons:35770,previousTons:null,harvestedHa:null,previousHa:null},
 {id:'puerto-princesa',area:'Puerto Princesa HUC',productionTons:2242,previousTons:null,harvestedHa:null,previousHa:null},
 {id:'palawan-plus-ppc',area:'Palawan including Puerto Princesa HUC',productionTons:38012,previousTons:86026,harvestedHa:10843,previousHa:21179},
] as const;
export function recentPalay(id:string){return recentPalayRows.find(row=>row.id===id)??null;}
export function mountRecentPalay(container:HTMLElement){
 const section=document.createElement('details');const summary=document.createElement('summary');summary.textContent='Recent rice (palay) harvest · July–September 2026';section.append(summary);
 const note=document.createElement('p');note.className='muted';note.textContent='Final PSA quarterly survey estimates. Separate province and city production; the harvested-area and prior-year figures shown are only available here for the combined scope. Harvested area is the area actually harvested this quarter, not permanent farm acreage. Palay is unmilled rice; no farm or municipal estimate, retail supply or prices.';section.append(note);
 const table=document.createElement('table');const caption=document.createElement('caption');caption.textContent='Production (metric tonnes) and harvested area (hectares)';table.append(caption);const th=table.insertRow();for(const title of ['Reporting area','2026 production','2025 production','2026 area','2025 area']){const cell=document.createElement('th');cell.scope='col';cell.textContent=title;th.append(cell)}
 const fmt=(v:number|null)=>v===null?'Not included':v.toLocaleString('en-PH');for(const row of recentPalayRows){const tr=table.insertRow();for(const v of [row.area,fmt(row.productionTons),fmt(row.previousTons),fmt(row.harvestedHa),fmt(row.previousHa)])tr.insertCell().textContent=v}
 const scroll=document.createElement('div');scroll.style.overflowX='auto';scroll.append(table);section.append(scroll);const source=document.createElement('a');source.href=recentPalaySource.url;source.textContent=recentPalaySource.name;source.target='_blank';source.rel='noopener noreferrer';const cite=document.createElement('p');cite.className='muted';cite.append(source,' · '+recentPalaySource.release+' · '+recentPalaySource.locator+' · '+recentPalaySource.license);section.append(cite);container.append(section);
}
