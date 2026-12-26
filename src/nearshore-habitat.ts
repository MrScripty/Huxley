/** Factual published aggregate only. Separate from GEBCO bathymetry and map geometry. */
export const nearshoreSnapshot={
  "report": "Simpson et al. (2024), Nearshore Marine Benthic Features of Palawan Municipalities, The Philippines; University of Sydney / PCSD; ISBN 978-971-0475-43-8",
  "reportUrl": "https://pkp-new.pcsd.gov.ph/wp-content/uploads/2025/02/Palawan_SDB_report_2024_FINAL-3.pdf#page=96",
  "methodsUrl": "https://pkp-new.pcsd.gov.ph/wp-content/uploads/2025/02/Palawan_SDB_report_2024_FINAL-3.pdf#page=6",
  "catalogUrl": "https://pcsd-geonode.org/",
  "page": 96,
  "table": 64,
  "studyYear": 2024,
  "sourceDate": null,
  "verticalReference": "mean sea level",
  "totalAreaHa": 23360.6,
  "medianModeledElevationM": -4.8,
  "classes": [
    {
      "id": "coral",
      "areaHa": 8283.1
    },
    {
      "id": "mixedRock",
      "areaHa": 5392.5
    },
    {
      "id": "denseSeagrass",
      "areaHa": 1.5
    },
    {
      "id": "sediment",
      "areaHa": 9683.5
    }
  ]
} as const;
export const nearshoreNotice='Historical model summary for the shallow mapped portion of the Puerto Princesa City study. Areas do not measure the entire bay or legal waters, and habitat classes do not measure coral health or seagrass density on the ground today. Signed elevation is relative to mean sea level, not surveyed depth or navigation advice. Source image acquisition date, local raster coverage and public reuse rights are unverified; no raster or habitat geometry is included.';
const labels:Record<typeof nearshoreSnapshot.classes[number]['id'],string>={
 coral:'Coral-predominant class',
 mixedRock:'Mixed rock, coral or macroalgae class',
 denseSeagrass:'Dense-seagrass model class',
 sediment:'Sediment-predominant class',
};
const fmt=(n:number)=>n.toLocaleString('en-PH',{minimumFractionDigits:1,maximumFractionDigits:1});
export function appendNearshoreHabitat(container:HTMLElement,doc:Document=container.ownerDocument){
 const section=doc.createElement('details');section.id='ppc-nearshore-model';
 const heading=doc.createElement('summary');heading.textContent='Puerto Princesa modeled nearshore habitats · 2024 study';section.append(heading);
 const facts=doc.createElement('p');facts.textContent=fmt(nearshoreSnapshot.totalAreaHa)+' ha in the published mapped analysis; median modeled elevation −'+fmt(Math.abs(nearshoreSnapshot.medianModeledElevationM))+' m relative to mean sea level.';section.append(facts);
 const table=doc.createElement('table');table.setAttribute('aria-label','Modeled nearshore habitat class areas');table.style.width='100%';
 const header=table.createTHead().insertRow();
 for(const label of ['Study class','Area (ha)']){const th=doc.createElement('th');th.scope='col';th.textContent=label;header.append(th);}
 const body=table.createTBody();
 for(const row of nearshoreSnapshot.classes){const tr=body.insertRow();const name=doc.createElement('th');name.scope='row';name.textContent=labels[row.id];tr.append(name);tr.insertCell().textContent=fmt(row.areaHa);}
 section.append(table);
 const note=doc.createElement('p');note.className='muted';note.textContent=nearshoreNotice;section.append(note);
 const credit=doc.createElement('p');credit.textContent=nearshoreSnapshot.report+'. ';
 for(const [label,url] of [['Published table 64 · page 96',nearshoreSnapshot.reportUrl],['Methods · page 6',nearshoreSnapshot.methodsUrl],['Public GeoNode catalog reference',nearshoreSnapshot.catalogUrl]]){const a=doc.createElement('a');a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.textContent=label;credit.append(a,doc.createTextNode(' · '));}
 section.append(credit);container.append(section);
}
