// Factual numeric transcription: PALECO 44th AGMA, Annual Reliability Report (printed p24).
// The table has no explicit SAIDI unit; p12 describes its standard in minutes per consumer/year.
export const palecoAreaReliabilitySource={
 year:2025, table:'Annual Reliability Report, printed p24', publication:'2026-05',
 url:'https://paleco.net/paleco/wp-content/uploads/2026/05/PALECOs-44th-AGMA-Souvenir-Program.pdf#page=26',
 unitReference:'https://paleco.net/paleco/wp-content/uploads/2026/05/PALECOs-44th-AGMA-Souvenir-Program.pdf#page=14'
} as const
export const palecoCategories=['All others','Scheduled','Power supplier'] as const
export const palecoMetrics=['SAIFI','SAIDI','MAIFI'] as const
type ReliabilityIndices=readonly [saifi:number,saidi:number,maifi:number]
type ReliabilityArea={area:string;indices:readonly [ReliabilityIndices,ReliabilityIndices,ReliabilityIndices]}
export const palecoAreaReliability=[
 {area:'Puerto Princesa City',indices:[[3.71,290.76,16.04],[4.84,1017.23,31.79],[18.87,2078.68,0.62]]},
 {area:'Aborlan – Narra – Quezon',indices:[[4.58,359.46,21.13],[1.83,274.26,0.05],[5.96,1162.18,0.09]]},
 {area:'Brooke’s Point – Bataraza – Sofronio Española',indices:[[3.81,294.58,12.64],[0.92,312.72,0.00],[3.50,578.82,0.02]]},
 {area:'Roxas',indices:[[0.87,76.14,2.96],[0.17,34.11,0.00],[1.42,390.71,0.00]]},
 {area:'Taytay',indices:[[0.95,112.56,1.81],[0.12,31.87,0.00],[1.47,460.86,0.00]]}
] as const satisfies readonly ReliabilityArea[]
export const palecoScopeNote='PALECO reporting areas only, not all of Palawan. Combined areas remain combined; individual municipality values are not given. Unlisted places (e.g. Coron) are unknown. No sums across categories or reporting areas; these values are not live uptime, outage predictions, or a service coverage map.'
export const palecoMetricNote='SAIFI: average interruptions per customer; SAIDI: average interruption duration per customer; MAIFI: average frequency of momentary interruptions per customer. The area table omits the SAIDI unit; the same report elsewhere states the SAIDI standard in minutes per consumer per year. Duration values are shown exactly as reported, without conversion.'
// No fallback to a parent grouping for an individual municipality, and no synthesized total.
export function palecoReliabilityForArea(area:string){return palecoAreaReliability.find(row=>row.area===area)??null}
export function appendPalecoAreaReliability(container:HTMLElement){
 const section=document.createElement('details');const summary=document.createElement('summary');summary.textContent='PALECO electricity interruption indices · 2025';section.append(summary)
 const scope=document.createElement('p');scope.className='muted';scope.textContent=palecoScopeNote;section.append(scope)
 const metrics=document.createElement('p');metrics.className='muted';metrics.textContent=palecoMetricNote;section.append(metrics)
 const select=document.createElement('select');select.setAttribute('aria-label','PALECO reported interruption category')
 for(const [index,label] of palecoCategories.entries()){const option=document.createElement('option');option.value=String(index);option.textContent=label;select.append(option)}section.append(select)
 const scroll=document.createElement('div');scroll.style.overflowX='auto';const table=document.createElement('table');const caption=document.createElement('caption');table.append(caption);const header=table.createTHead().insertRow()
 for(const title of ['Reporting area',...palecoMetrics]){const th=document.createElement('th');th.scope='col';th.textContent=title;header.append(th)}
 const body=table.createTBody();scroll.append(table);section.append(scroll)
 function render(){
  const index=select.selectedIndex;caption.textContent='2025 · '+palecoCategories[index]+' · reported indices';body.replaceChildren()
  for(const row of palecoAreaReliability){const tr=body.insertRow();const name=document.createElement('th');name.scope='row';name.textContent=row.area;tr.append(name)
   const indices=row.indices[index];if(indices){for(const value of indices)tr.insertCell().textContent=value.toFixed(2)}
  }
 }
 select.addEventListener('change',render);render()
 for(const [url,label] of [[palecoAreaReliabilitySource.url,'PALECO 44th AGMA · Annual Reliability Report (printed p24)'],[palecoAreaReliabilitySource.unitReference,'Same report · reliability standard (printed p12)']]){const p=document.createElement('p');const link=document.createElement('a');link.href=url;link.target='_blank';link.rel='noopener noreferrer';link.textContent=label;p.append(link);section.append(p)}
 container.append(section)
}
