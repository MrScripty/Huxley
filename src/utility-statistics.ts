import {appendPpcwdService} from './ppcwd-service.ts'
import {appendMlabCityPerformance} from './mlab-performance.ts'
import {appendPalecoAreaReliability} from './paleco-reliability.ts'
// Historical, household-level summary estimates. Public PSA data, CC BY 4.0.
export const utilitySources={
 internet:{ref:'2024-SR-39',released:'2024-05-13',url:'https://rssomimaropa.psa.gov.ph/statistics/cph/node/1684057501'},
 province:{ref:'2024-SR-91',released:'2024-10-25',url:'https://rssomimaropa.psa.gov.ph/content/characteristics-households-province-palawan-2020-census-population-and-housing'},
 city:{ref:'2024-SR-86',released:'2024-10-17',url:'https://rssomimaropa.psa.gov.ph/content/characteristics-households-city-puerto-princesa-2020-census-population-and-housing'}
} as const
export const utilityReferenceDate='2020-05-01'
export type UtilityMetric='internet'|'electricLighting'|'solarLighting'|'ownDrinkingFaucet'|'sharedDrinkingFaucet'|'waterRefill'|'ownCookingFaucet'|'sharedCookingFaucet'|'improvedSanitation'|'pipedSewer'|'garbageCollection'
export const utilityLabels:Record<UtilityMetric,string>={internet:'Reported internet access',electricLighting:'Electricity for household lighting',solarLighting:'Solar panel/lamp for lighting',ownDrinkingFaucet:'Own community-system faucet, main drinking source',sharedDrinkingFaucet:'Shared community-system faucet, main drinking source',waterRefill:'Water refilling station, main drinking source',ownCookingFaucet:'Own community-system faucet, main cooking-water source',sharedCookingFaucet:'Shared community-system faucet, main cooking-water source',improvedSanitation:'Improved toilet facility',pipedSewer:'Flush to piped sewer',garbageCollection:'Kitchen waste collected by truck'}
export const householdServices=[
 {id:'palawan-province',name:'Palawan Province (excludes Puerto Princesa)',households:230809,source:'province',pct:{internet:37.7,electricLighting:55.4,solarLighting:37.1,ownDrinkingFaucet:16.8,sharedDrinkingFaucet:13.3,waterRefill:16.4,ownCookingFaucet:24.5,sharedCookingFaucet:15.1,improvedSanitation:81.5,pipedSewer:4.4,garbageCollection:27.1}},
 {id:'puerto-princesa',name:'Puerto Princesa City',households:82100,source:'city',pct:{internet:59.7,electricLighting:89.6,solarLighting:6.5,ownDrinkingFaucet:24.1,sharedDrinkingFaucet:8,waterRefill:55.9,ownCookingFaucet:69.6,sharedCookingFaucet:12.1,improvedSanitation:93.9,pipedSewer:11.6,garbageCollection:70.7}}
] as const
// These are selected area rates from the same release (not all municipality estimates).
export const selectedInternetRates=[{name:'Coron',percent:56.6},{name:'Narra',percent:52.6},{name:'Agutaya',percent:51.1},{name:'San Vicente',percent:50.1},{name:'Busuanga',percent:47.9},{name:'Balabac',percent:15.7}] as const
export function utilityComparison(metric:UtilityMetric){return householdServices.map(row=>({area:row.name,percent:row.pct[metric],source:metric==='internet'?utilitySources.internet:utilitySources[row.source]}))}
export function attachUtilityStatistics(container:HTMLElement){
 const h=document.createElement('h2');h.textContent='Household services • historical';container.append(h)
 const note=document.createElement('p');note.className='muted';note.textContent='2020 Census of Population and Housing; PSA published in 2024. Estimated from 20% sample of eligible households; excludes temporary relocation, homeless and other special dwelling categories. Provincial estimate excludes Puerto Princesa. These describe household choices/access, not infrastructure coverage, uptime, water safety, quality or present-day service.';container.append(note)
 const picker=document.createElement('select');picker.setAttribute('aria-label','Household service measure');for(const [value,label] of Object.entries(utilityLabels)){const opt=document.createElement('option');opt.value=value;opt.textContent=label;picker.append(opt)}container.append(picker)
 const panel=document.createElement('div');container.append(panel)
 function appendRate(area:string,percent:number,source?:{url:string;ref:string;released:string}){
 const row=document.createElement('article');row.className='source';const title=document.createElement('strong');title.textContent=area;const detail=document.createElement('p');detail.textContent=percent.toFixed(1)+'% of households';const progress=document.createElement('progress');progress.max=100;progress.value=percent;progress.setAttribute('aria-label',area+' percent');row.append(title,detail,progress)
 if(source){const link=document.createElement('a');link.href=source.url;link.target='_blank';link.rel='noopener noreferrer';link.textContent='PSA '+source.ref+' • '+source.released;row.append(link)}
 panel.append(row)
 }
 function render(){panel.replaceChildren();const metric=picker.value as UtilityMetric;for(const row of utilityComparison(metric))appendRate(row.area,row.percent,row.source);if(metric==='internet'){const sub=document.createElement('h3');sub.textContent='Selected municipality estimates';panel.append(sub);for(const row of selectedInternetRates)appendRate(row.name,row.percent)}}
 picker.addEventListener('change',render);render()
 const footer=document.createElement('p');footer.className='muted';footer.textContent='Source: Philippine Statistics Authority (CC BY 4.0). No current cell/fiber service maps, grid or water-system uptime, or live availability measurements are integrated.';container.append(footer)
 appendBarangaySignals(container)
 appendConnectivityReports(container)
 appendMlabCityPerformance(container)
 appendPpcwdService(container)
 appendPalecoAreaReliability(container)
}

// Public government DICT figures reported by PIA; dated administrative programme snapshots.
export const dictConnectivityReports = [
 {date:'2026-07-17',scope:'Palawan (DICT programme reporting; administrative breakdown not supplied)',operationalSites:639,existingSites:null,downSites:null,schoolsLaunched:207,url:'https://pia.gov.ph/news/dict-launches-digital-bayanihan-caravan-in-palawan/'},
 {date:'2026-02-27',scope:'Palawan (DICT provincial programme reporting)',operationalSites:null,existingSites:345,downSites:115,schoolsLaunched:null,url:'https://pia.gov.ph/news/dict-backs-sanggunian-push-to-assess-connectivity-in-palawan/'}
] as const
export const paleCoReliabilityReference='https://paleco.net/paleco/wp-content/uploads/2026/05/PALECOs-44th-AGMA-Souvenir-Program.pdf#page=14'
export function connectivityRows(report:typeof dictConnectivityReports[number]){
 return [
  {label:'Operational Free Wi-Fi sites',count:report.operationalSites},
  {label:'Existing programme sites',count:report.existingSites},
  {label:'Programme sites down at reporting',count:report.downSites},
  {label:'Public schools included in Wi-Fi launch',count:report.schoolsLaunched}
 ].filter(row=>row.count!==null)
}
function appendConnectivityReports(container:HTMLElement){
 const title=document.createElement('h3');title.textContent='Public Wi-Fi programme availability • dated';container.append(title)
 const caveat=document.createElement('p');caveat.className='muted';caveat.textContent='DICT programme figures reported by the Philippine Information Agency (PIA). Different reporting snapshots, not a comparable uptime series. Coverage areas, network speeds, cell/fiber reach and current availability are unknown.';container.append(caveat)
 for(const report of dictConnectivityReports){
  const card=document.createElement('article');card.className='source';const heading=document.createElement('strong');heading.textContent='Reported '+report.date;const scope=document.createElement('p');scope.className='muted';scope.textContent=report.scope;card.append(heading,scope)
  for(const row of connectivityRows(report)){const entry=document.createElement('p');entry.textContent=(row.count??'—').toLocaleString()+' '+row.label;card.append(entry)}
  const link=document.createElement('a');link.href=report.url;link.target='_blank';link.rel='noopener noreferrer';link.textContent='Official DICT report via PIA • public domain';card.append(link);container.append(card)
 }
 const power=document.createElement('p');power.className='muted';power.textContent='For published historical PALECO cooperative system-reliability indices, see the provider’s 2025 report (published May 2026). It is not a Palawan-wide measured uptime feed.'
 const link=document.createElement('a');link.href=paleCoReliabilityReference;link.rel='noopener noreferrer';link.target='_blank';link.textContent='PALECO 44th annual meeting report • system reliability';container.append(power,link)
}

// PSA 2020 CPH Report No. 6, Table O, printed page 72 (published June 2022).
export const barangaySignalSource={referenceDate:'2020-05-01',publication:'2022-06',table:'Table O, printed p. 72',url:'https://psa.gov.ph/system/files/main-publication/2_Report%2520No.6_Brgy%2520Characteristics_26April2023_RRDH_CRD-signed.pdf?vcode=-3#page=90',license:'Philippine Statistics Authority, CC BY 4.0 unless otherwise stated'} as const;
export const barangaySignalPresence=[
 {id:'palawan-province',area:'Palawan Province (excludes Puerto Princesa)',barangays:367,cellular:364,cellularPercent:99.18,landline:1,landlinePercent:0.27},
 {id:'puerto-princesa',area:'Puerto Princesa HUC',barangays:66,cellular:66,cellularPercent:100,landline:28,landlinePercent:42.42}
] as const;
export const signalScopeNote='Barangay officials reported whether a signal or facility was present; PSA did not field-validate every response. The percentages count barangays, not people or land area, and cannot establish signal strength, mobile data, 4G/5G, provider coverage, uptime or current service.';
function appendBarangaySignals(container:HTMLElement){
 const section=document.createElement('details');const summary=document.createElement('summary');summary.textContent='Reported barangay telephone availability · 2020';section.append(summary);
 const note=document.createElement('p');note.className='muted';note.textContent='Census reference 1 May 2020. '+signalScopeNote;section.append(note);
 const table=document.createElement('table');const caption=document.createElement('caption');caption.textContent='Number and share of barangays reporting presence';table.append(caption);const header=table.insertRow();for(const v of ['Reporting area','Cellular phone signal','Landline or calling station']){const cell=document.createElement('th');cell.scope='col';cell.textContent=v;header.append(cell)}
 for(const row of barangaySignalPresence){const tr=table.insertRow();const name=document.createElement('th');name.scope='row';name.textContent=row.area;tr.append(name);for(const key of ['cellular','landline'] as const)tr.insertCell().textContent=row[key]+' / '+row.barangays+' ('+row[key==='cellular'?'cellularPercent':'landlinePercent'].toFixed(2)+'%)'}
 const scroll=document.createElement('div');scroll.style.overflowX='auto';scroll.append(table);section.append(scroll);
 const source=document.createElement('a');source.href=barangaySignalSource.url;source.target='_blank';source.rel='noopener noreferrer';source.textContent='PSA 2020 CPH Report No. 6 · '+barangaySignalSource.table+' · June 2022';section.append(source);container.append(section);
}
