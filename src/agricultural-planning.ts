/** Public factual comparison only; no copied source map, geometry or legend artwork. */
export const agriculturePlanningSource={
 agency:'BSWM, 2022 NPAAAD Map Series',seriesYear:2022,reviewed:'2026-12-26',
 scope:'Aborlan and Narra municipal planning summaries, Palawan province; source political boundaries explicitly non-authoritative.',
 urls:{
  Aborlan:'https://www.bswm.da.gov.ph/npaaad%26safdz/wp-content/uploads/2025/05/PALAWAN-NPAAAD_Aborlan-2.pdf#page=1',
  Narra:'https://www.bswm.da.gov.ph/npaaad%26safdz/wp-content/uploads/2025/05/PALAWAN-NPAAAD_Narra-2.pdf#page=1',
 },
} as const;
export const agriculturalPlanningAreas=['Aborlan','Narra'] as const;
export type PlanningArea=typeof agriculturalPlanningAreas[number];
type PlanningCategory='irrigated'|'nonIrrigatedAlluvial'|'industrialCrops'|'fishery'|'fundedIrrigable'|'highland'|'fragile'|'forest'|'built'|'other';
export const agriculturalPlanningRows:readonly {key:PlanningCategory;label:string;hectares:Readonly<Record<PlanningArea,number|null>>}[]=[
 {key:'irrigated',label:'Irrigated land class',hectares:{Aborlan:5402.45,Narra:14112.66}},
 {key:'nonIrrigatedAlluvial',label:'Suitable alluvial plains, not irrigated',hectares:{Aborlan:11825.91,Narra:11426.20}},
 {key:'industrialCrops',label:'Agro-industrial cropland class',hectares:{Aborlan:6322.61,Narra:4036.08}},
 {key:'fishery',label:'Fishery area class',hectares:{Aborlan:251.17,Narra:249.10}},
 {key:'fundedIrrigable',label:'Irrigable land with funded projects',hectares:{Aborlan:0,Narra:0}},
 {key:'highland',label:'Highland crop suitability class',hectares:{Aborlan:0,Narra:0}},
 {key:'fragile',label:'Fragile agricultural land class',hectares:{Aborlan:0,Narra:0}},
 {key:'forest',label:'Forest / watershed area',hectares:{Aborlan:null,Narra:null}},
 {key:'built',label:'Built-up area',hectares:{Aborlan:null,Narra:null}},
 {key:'other',label:'Other miscellaneous area',hectares:{Aborlan:null,Narra:null}},
];
export const agriculturalPlanningTotal:Readonly<Record<PlanningArea,number>>={Aborlan:23802.14,Narra:29824.04};
export const agriculturalPlanningNotice='Historical planning classes, not measured current irrigation or water availability, parcel zoning or permission, production, or profitability. Totals cover quantified classes only, not total municipal land area. Published zero is a table value, not proof of absence; unquantified classes are not zero.';
export const formatPlanningHectares=(value:number|null)=>value===null?'Not quantified':value.toLocaleString('en-PH',{minimumFractionDigits:2,maximumFractionDigits:2});
export function mountAgriculturalPlanning(container:HTMLElement,doc:Document=container.ownerDocument){
 const details=doc.createElement('details');details.id='agricultural-planning-context';
 const heading=doc.createElement('summary');heading.textContent='Aborlan and Narra agricultural planning';details.append(heading);
 const intro=doc.createElement('p');intro.textContent=agriculturePlanningSource.scope+' '+agriculturePlanningSource.agency+'; historical reference mapping, source sheets hosted under May 2025 paths, not a new 2025 survey.';details.append(intro);
 const table=doc.createElement('table');table.setAttribute('aria-label','Historical agricultural planning areas in hectares');table.style.cssText='width:100%;font-size:12px;text-align:right';
 const header=table.createTHead().insertRow();
 for(const name of ['Category (ha)',...agriculturalPlanningAreas]){const th=doc.createElement('th');th.scope='col';th.textContent=name;header.append(th);}
 const body=table.createTBody();
 for(const row of agriculturalPlanningRows){const tr=body.insertRow();tr.dataset.category=row.key;const name=doc.createElement('th');name.scope='row';name.textContent=row.label;name.style.textAlign='left';tr.append(name);for(const area of agriculturalPlanningAreas)tr.insertCell().textContent=formatPlanningHectares(row.hectares[area]);}
 const total=table.createTFoot().insertRow();const label=doc.createElement('th');label.scope='row';label.textContent='Total quantified classes';label.style.textAlign='left';total.append(label);
 for(const area of agriculturalPlanningAreas)total.insertCell().textContent=formatPlanningHectares(agriculturalPlanningTotal[area]);
 details.append(table);
 const note=doc.createElement('p');note.className='muted';note.textContent=agriculturalPlanningNotice;details.append(note);
 const attribution=doc.createElement('p');attribution.className='muted';attribution.textContent='Source sheets (one summary per municipality, not additive): ';
 agriculturalPlanningAreas.forEach((area,i)=>{if(i)attribution.append(doc.createTextNode(' · '));const link=doc.createElement('a');link.href=agriculturePlanningSource.urls[area];link.textContent=area;link.rel='noopener noreferrer';link.target='_blank';attribution.append(link);});
 details.append(attribution);container.append(details);
}
