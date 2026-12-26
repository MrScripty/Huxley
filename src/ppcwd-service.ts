// Reported factual aggregates, not network coverage or measured uptime.
export const ppcwdSourceIndex='https://ppcwater.gov.ph/transparency/transparency-seal/';
export const ppcwdServiceRows=[
  {
    "date": "2025-12-31",
    "active": 58841,
    "metered": 58841,
    "barangaysServed": 53,
    "totalBarangays": 66,
    "reportedBarangayShare": 80.3,
    "nonRevenueWaterYtdPercent": 18.88,
    "continuityKpiRaw": "Y",
    "continuityPercent": null,
    "source": "https://drive.google.com/file/d/1d7hNWtzOjtFkZhspKtS6oqrp9A2sN_72/view?usp=sharing"
  },
  {
    "date": "2026-06-30",
    "active": 59268,
    "metered": 59268,
    "barangaysServed": 54,
    "totalBarangays": 66,
    "reportedBarangayShare": 81.8,
    "nonRevenueWaterYtdPercent": 18.88,
    "continuityKpiRaw": "Y",
    "continuityPercent": null,
    "source": "https://drive.google.com/file/d/1B_CpSQIctRMmP8cnoK8EGi9yQ2EdAMd0/view?usp=drive_link"
  },
  {
    "date": "2026-09-30",
    "active": 60055,
    "metered": 60055,
    "barangaysServed": 54,
    "totalBarangays": 66,
    "reportedBarangayShare": 81.8,
    "nonRevenueWaterYtdPercent": 18.83,
    "continuityKpiRaw": "Y",
    "continuityPercent": null,
    "source": "https://drive.google.com/file/d/1XrRlqFhnd228E0JF8CYaTXkfNJdcM3D1/view"
  }
] as const;
export const ppcwdServiceCaveat='District-reported snapshots for Puerto Princesa City Water District only. Barangay counts indicate reported presence of district service, not geographic or household coverage. YTD non-revenue water is a reported performance indicator, not outage time or physical leakage alone. The 24/7 service KPI lists Y for each month despite its percentage label: continuity percentage is not reported numerically and cannot be inferred. No live water-system uptime, outage, safety or quality measurement.';
export const formatDistrictCount=(n:number)=>n.toLocaleString('en-PH');
export function appendPpcwdService(container:HTMLElement,doc:Document=container.ownerDocument){
 const section=doc.createElement('details');section.id='ppcwd-service-history';
 const summary=doc.createElement('summary');summary.textContent='Puerto Princesa district water service · dated';section.append(summary);
 const note=doc.createElement('p');note.className='muted';note.textContent=ppcwdServiceCaveat;section.append(note);
 const scroller=doc.createElement('div');scroller.style.overflowX='auto';
 const table=doc.createElement('table');table.setAttribute('aria-label','District water service reported snapshots');
 const header=table.createTHead().insertRow();
 for(const label of ['Month ended','Active / metered connections','Barangays served / total','Non-revenue water (YTD)','24/7 service %']){const th=doc.createElement('th');th.scope='col';th.textContent=label;header.append(th);}
 const body=table.createTBody();
 for(const row of ppcwdServiceRows){
  const tr=body.insertRow();tr.dataset.month=row.date;
  const month=doc.createElement('th');month.scope='row';
  const link=doc.createElement('a');link.href=row.source;link.target='_blank';link.rel='noopener noreferrer';link.textContent=row.date;month.append(link);tr.append(month);
  for(const value of [formatDistrictCount(row.active)+' / '+formatDistrictCount(row.metered),row.barangaysServed+' / '+row.totalBarangays+' ('+row.reportedBarangayShare.toFixed(1)+'%)',row.nonRevenueWaterYtdPercent.toFixed(2)+'%','Not quantified (source: Y)'])tr.insertCell().textContent=value;
 }
 scroller.append(table);section.append(scroller);
 const source=doc.createElement('a');source.href=ppcwdSourceIndex;source.target='_blank';source.rel='noopener noreferrer';source.textContent='PPCWD Transparency Seal · Monthly Data Sheets, pages 1 and 6';section.append(source);container.append(section);
}
