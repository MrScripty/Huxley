// Annual public civilian passenger movements, derived from CAAP workbook totals.
// Do not bundle source XLS or infer missing airport data as zero.
export type AirYear=2024|2025
export const airSources={
 2024:{url:'https://www.caap.gov.ph/wp-content/uploads/2026/03/AirpasscarANNUAL-2024.xls',sha256:'285a8754fc945c95ecb4fabf6bd65f0bb8b9700d2b83462330abb2f42af689d2',sheet:'passenger'},
 2025:{url:'https://www.caap.gov.ph/wp-content/uploads/2026/03/AirpasscarANNUAL-2025-1.xls',sha256:'c9dbfa9ab98da3599d23271347856d8b5ddac443359a1bd78d08b3a827ca66bc',sheet:'passenger'}
} as const
export const airPassengerTotals=[
 {name:'Puerto Princesa',2024:1903294,2025:2020527,rows2024:[173,174,175,176,179],rows2025:[172,173,174,175,178]},
 {name:'Busuanga',2024:655791,2025:690747,rows2024:[140,141,143,146],rows2025:[139,140,142,145]},
 {name:'San Vicente',2024:6197,2025:12101,rows2024:[203,204],rows2025:[203]}
] as const
export function totalReportedPassengers(year:AirYear){return airPassengerTotals.reduce((sum,row)=>sum+row[year],0)}
export function attachAirPassengerStatistics(container:HTMLElement){
 const h=document.createElement('h2');h.textContent='Air passenger movements';container.append(h)
 const note=document.createElement('p');note.className='muted';note.textContent='CAAP calendar-year 2024/2025 workbook, sum of numeric commercial airline rows in passenger sheet, selected airports only. Movements are not unique visitors, missing report rows are not proof of zero travel, and this is neither a schedule nor a live flight tracker. El Nido and Cuyo lack a verified reported comparable numeric total here.';container.append(note)
 const selector=document.createElement('select');selector.setAttribute('aria-label','Passenger movement year');for(const y of [2025,2024]){const o=document.createElement('option');o.value=String(y);o.textContent=String(y);selector.append(o)}container.append(selector)
 const panel=document.createElement('div');container.append(panel)
 function render(){panel.replaceChildren();const year=Number(selector.value) as AirYear,total=totalReportedPassengers(year);const p=document.createElement('p');p.textContent='Selected airports combined: '+total.toLocaleString()+' recorded passenger movements';panel.append(p);for(const r of airPassengerTotals){const card=document.createElement('article');card.className='source';const name=document.createElement('strong');name.textContent=r.name;const detail=document.createElement('p');detail.textContent=r[year].toLocaleString()+' movements';const bar=document.createElement('progress');bar.max=total;bar.value=r[year];bar.setAttribute('aria-label',r.name+' share of selected airport movements');card.append(name,detail,bar);panel.append(card)}
 const link=document.createElement('a');link.href=airSources[year].url;link.target='_blank';link.rel='noopener noreferrer';link.textContent='Original CAAP '+year+' annual workbook';panel.append(link)}
 selector.addEventListener('change',render);render()
 const cameras=document.createElement('p');cameras.className='muted';cameras.textContent='Public visual source links (no in-app embed, source footage availability not verified):';container.append(cameras)
 for(const [label,url] of [['PAGASA official weather satellite imagery','https://www.pagasa.dost.gov.ph/products-and-services/satellite'],['PAGASA rainfall radar','https://pagasa.dost.gov.ph/radar'],['El Nido public tourism webcam on SkylineWebcams','https://www.skylinewebcams.com/en/webcam/philippines/mimaropa/palawan/el-nido.html']]){const p=document.createElement('p'),a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.textContent=label;p.append(a);container.append(p)}
}
