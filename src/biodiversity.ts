import {appendNearshoreHabitat} from './nearshore-habitat.ts';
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
/** Dated public aggregate only. No individual records, map points, sensitive species or observer metadata. */
export const birdObservationSnapshot={
 source:'Cornell Lab of Ornithology, EOD – eBird Observation Dataset (Imani et al., 2026), via GBIF',
 doi:'https://doi.org/10.15468/aomfnb',
 license:'CC BY 4.0',
 licenseUrl:'https://creativecommons.org/licenses/by/4.0/',
 retrieved:'2026-12-26',
 scope:'Philippines records with publisher-supplied state/province = Palawan, not boundary-filtered; Puerto Princesa inclusion is not independently resolved.',
 unit:'bird occurrence records',
 query:'https://api.gbif.org/v1/occurrence/search?limit=0&country=PH&stateProvince=Palawan&license=CC_BY_4_0&year=2020,2026&occurrenceStatus=PRESENT&datasetKey=4fa7b334-ce0d-4e88-aaae-2e0c138d049e&facet=year&facet=basisOfRecord&facet=classKey&facetLimit=20',
 total:60001,
} as const;
export const birdObservationYears:readonly {year:number;records:number|null}[]=[
 {year:2020,records:5701},{year:2021,records:3049},{year:2022,records:5649},
 {year:2023,records:12434},{year:2024,records:15561},{year:2025,records:17607},
 {year:2026,records:null},
];
export const birdObservationNotice='Counts reflect indexed human-observation occurrence records, influenced by reporting effort and database updates. They are not unique birds, census abundance, species richness, or evidence of wildlife population change. 2026 was not indexed under this filter at retrieval; this does not mean zero sightings.';
export function renderBirdObservations(container:HTMLElement,doc:Document=container.ownerDocument){
 const section=doc.createElement('section');section.id='bird-observation-effort';
 const heading=doc.createElement('h3');heading.textContent='Bird observation coverage';section.append(heading);
 const scope=doc.createElement('p');scope.textContent=birdObservationSnapshot.scope;section.append(scope);
 const total=doc.createElement('p');total.textContent=birdObservationSnapshot.total.toLocaleString('en-PH')+' indexed bird occurrence records (2020–25).';section.append(total);
 const table=doc.createElement('table');table.setAttribute('aria-label','Annual indexed bird occurrence records');table.style.width='100%';
 const header=table.createTHead().insertRow();
 for(const label of ['Year','Indexed records']){const th=doc.createElement('th');th.scope='col';th.textContent=label;header.append(th);}
 const body=table.createTBody();
 for(const item of birdObservationYears){const row=body.insertRow();const th=doc.createElement('th');th.scope='row';th.textContent=String(item.year);row.append(th);const td=row.insertCell();td.textContent=item.records===null?'Not indexed':item.records.toLocaleString('en-PH');}
 section.append(table);
 const notice=doc.createElement('p');notice.textContent=birdObservationNotice;section.append(notice);
 const credit=doc.createElement('p');credit.textContent=birdObservationSnapshot.source+'. Retrieved '+birdObservationSnapshot.retrieved+'. ';
 for(const [title,url] of [['Dataset DOI',birdObservationSnapshot.doi],[birdObservationSnapshot.license,birdObservationSnapshot.licenseUrl],['Aggregate query',birdObservationSnapshot.query]]){const link=doc.createElement('a');link.textContent=title;link.href=url;link.target='_blank';link.rel='noopener noreferrer';credit.append(link,doc.createTextNode(' · '));}
 section.append(credit);container.append(section);
}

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
 renderBirdObservations(container,doc);
 appendNearshoreHabitat(container,doc);
}
