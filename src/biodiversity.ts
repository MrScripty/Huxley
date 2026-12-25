/** Regional public ecological indicators. Deliberately no species coordinates. */
export type RegionalIndicator={label:string;value:number;unit:'species'|'percent';scope:string;period:string;source:string;note:string};
export const biodiversitySources={
 'pcsd2020':{title:'PCSD, State of Environment of Palawan UNESCO BR, 2020 · Table 5',url:'https://elibrary.pcsd.gov.ph/wp-content/uploads/2024/08/2020-State-of-Environment-Palawan-UNESCO-BR-PH.pdf#page=55'},
 'pcsd2024':{title:'PCSD, Palawan State of the Marine Environment 2024 · executive summary and introduction',url:'https://pcsd.gov.ph/wp-content/uploads/2025/02/PalawanSoME_2024_final_press.pdf'},
 'unesco':{title:'UNESCO Man and Biosphere Programme · Palawan reserve profile',url:'https://www.unesco.org/en/mab/palawan?hub=66369'},
} as const;
const landScope='Palawan regional terrestrial and freshwater inventory';
const landPeriod='2020 report (inventory, not a simultaneous census)';
const indicator=(label:string,value:number,note:string):RegionalIndicator=>({label,value,unit:'species',scope:landScope,period:landPeriod,source:'pcsd2020',note});
export const regionalBiodiversity:readonly RegionalIndicator[]=[
 indicator('Wild mammals',76,'Cetaceans and dugong excluded.'),
 indicator('Birds',326,'Includes migratory species.'),
 indicator('Reptiles',72,'Marine turtles excluded.'),
 indicator('Amphibians',27,'Recorded species; not population size.'),
 indicator('Fresh and brackish water fishes',170,'Cartilaginous fishes excluded.'),
 {label:'Marine fishes',value:1056,unit:'species',scope:'Palawan regional marine inventory',period:'2023 inventory cited in 2024 report',source:'pcsd2024',note:'Species records, not abundance.'},
 {label:'Corals',value:379,unit:'species',scope:'Palawan Biosphere Reserve',period:'UNESCO profile; inventory date unspecified',source:'unesco',note:'Do not use as a current status estimate.'},
 {label:'Seagrasses',value:13,unit:'species',scope:'Palawan Biosphere Reserve',period:'UNESCO profile; inventory date unspecified',source:'unesco',note:'Does not measure meadow area or condition.'},
 {label:'Mangroves',value:31,unit:'species',scope:'Palawan Biosphere Reserve',period:'UNESCO profile; inventory date unspecified',source:'unesco',note:'Does not measure forest area or condition.'},
 {label:'Marine habitat areas declining',value:51,unit:'percent',scope:'Palawan marine environment assessment',period:'2024 report; assessed trend over preceding five years',source:'pcsd2024',note:'Expert elicitation and participatory mapping, not a satellite-derived percentage of total provincial area.'},
];
export const biodiversityNotice='Regional historical indicators, not parcel-level inventories, local sighting maps, current abundance, or wildlife distribution forecasts. Different inventory years, definitions and methods are not directly comparable.';
export const habitatGuide=[
 {class:'Tree cover',context:'Forest structure can support a range of terrestrial habitats; mapped tree cover cannot establish a particular species or habitat quality.'},
 {class:'Mangroves',context:'Coastal woody wetlands can support juvenile fish and shoreline protection. A mapped class does not establish condition, species or legal zoning.'},
 {class:'Permanent water',context:'Water cover alone cannot distinguish coral, seagrass, deep ocean or ecosystem quality.'}
] as const;
export function renderBiodiversity(container:HTMLElement,doc:Document=container.ownerDocument){
 container.replaceChildren();
 const intro=doc.createElement('p');intro.textContent=biodiversityNotice;container.append(intro);
 const dl=doc.createElement('dl');
 for(const item of regionalBiodiversity){
  const dt=doc.createElement('dt');dt.textContent=item.label;
  const dd=doc.createElement('dd');dd.textContent=item.value.toLocaleString('en-PH')+(item.unit==='percent'?'%':' species')+' · '+item.period+'. '+item.note;
  const info=biodiversitySources[item.source as keyof typeof biodiversitySources];
  if(info){const link=doc.createElement('a');link.href=info.url;link.textContent=' Source';link.target='_blank';link.rel='noopener noreferrer';dd.append(link);}
  dl.append(dt,dd);
 }
 container.append(dl);
}
