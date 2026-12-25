// Published summary statistics, not raw weather observations.
export const CLIMATE_SOURCE='https://www.pagasa.dost.gov.ph/climate/climate-data';
const base='https://pubfiles.pagasa.dost.gov.ph/pagasaweb/files/cad/CLIMATOLOGICAL%20NORMALS%20%281991-2020%29/';
export const months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'] as const;
export type StationNormal=Readonly<{name:string;source:string;period:'1991–2020';rainMm:readonly number[];rainDays:readonly number[];meanTempC:readonly number[];annualRainMm:number;annualRainDays:number;annualMeanTempC:number}>;
export const climateNormals:readonly StationNormal[]=[
 {name:'Puerto Princesa',source:base+'PUERTO%20PRINCESA.pdf',period:'1991–2020',
 rainMm:[55.6,30.7,37.1,49.3,125.8,157.0,170.4,173.4,172.0,212.9,196.3,174.9],rainDays:[5,3,4,5,10,14,15,14,14,15,12,9],meanTempC:[27.3,27.4,28.1,28.9,29.1,28.4,28,28,28,27.9,27.9,27.7],annualRainMm:1555.4,annualRainDays:120,annualMeanTempC:28.1},
 {name:'Coron',source:base+'CORON.pdf',period:'1991–2020',
 rainMm:[19.2,22.9,15.4,37.0,186.9,318.7,521.5,471.7,470.4,241.2,107.1,90.3],rainDays:[3,2,3,4,11,17,21,19,20,14,7,6],meanTempC:[28,28.1,28.7,29.5,29.3,28.3,27.5,27.7,27.6,28.2,28.6,28.2],annualRainMm:2502.3,annualRainDays:127,annualMeanTempC:28.3},
 {name:'Cuyo',source:base+'CUYO.pdf',period:'1991–2020',
 rainMm:[15.0,7.1,25.5,35.0,178.4,315.1,408.9,380.4,315.5,260.8,105.6,71.0],rainDays:[3,3,3,3,11,17,21,19,19,14,6,5],meanTempC:[28,28.1,28.8,29.7,29.5,28.8,28.4,28.5,28.5,28.7,29,28.3],annualRainMm:2118.3,annualRainDays:124,annualMeanTempC:28.7}
];
/** Precipitation volume falling on a horizontal projected area, before all losses. */
export function precipitationVolumeL(rainMm:number,areaM2:number):number {
 if(!Number.isFinite(rainMm)||!Number.isFinite(areaM2)||rainMm<0||areaM2<0)throw Error('Rainfall and area must be finite and nonnegative');
 return rainMm*areaM2;
}
export function normalsForMonth(station:StationNormal,month:number){
 if(!Number.isInteger(month)||month<0||month>=12)throw Error('Invalid month');
 return {rainMm:station.rainMm[month],rainDays:station.rainDays[month],meanTempC:station.meanTempC[month]};
}
export function mountClimatePanel(container:HTMLElement){
 const section=document.createElement('section');
 section.innerHTML='<h2>Climate &amp; rainfall seasonality</h2><p>Official station normals for 1991–2020, not a forecast, weather observation at the selected location, or rainfall intensity.</p><label>Station <select data-station aria-label="Station"></select></label><label>Month <select data-month aria-label="Month"></select></label><div data-summary role="status"></div><div data-chart style="display:grid;gap:.25rem"></div><label>Horizontal catchment or roof area (m²) <input data-area type="number" min="0" max="1000000" step="1" value="100"></label><p data-water></p><p>Gross precipitation volume only. No runoff coefficient, evapotranspiration, infiltration, drainage, tank capacity or flood-discharge estimate. Extreme storm design requires short-duration intensity/frequency data. Station measurements do not represent every terrain or microclimate.</p><p><a data-source target="_blank" rel="noopener noreferrer">PAGASA source table</a> · <a href="'+CLIMATE_SOURCE+'" target="_blank" rel="noopener noreferrer">Climate data and methods</a></p>';
 container.append(section);
 const station=section.querySelector<HTMLSelectElement>('[data-station]')!,month=section.querySelector<HTMLSelectElement>('[data-month]')!,area=section.querySelector<HTMLInputElement>('[data-area]')!;
 climateNormals.forEach((s,i)=>station.add(new Option(s.name,String(i))));months.forEach((m,i)=>month.add(new Option(m,String(i))));
 month.value=String(new Date(Date.now()+8*3600000).getUTCMonth());
 function render(){
  const s=climateNormals[Number(station.value)],m=normalsForMonth(s,Number(month.value));
  section.querySelector('[data-summary]')!.textContent=`${s.name}: ${m.rainMm.toFixed(1)} mm, ${m.rainDays} rainy days (≥1 mm), mean ${m.meanTempC.toFixed(1)} °C. Annual normal ${s.annualRainMm.toFixed(1)} mm.`;
  const chart=section.querySelector('[data-chart]')!;chart.replaceChildren();
  s.rainMm.forEach((value,i)=>{const row=document.createElement('div');row.style.cssText='display:grid;grid-template-columns:3em 1fr 5em;align-items:center;gap:.35em';const name=document.createElement('span');name.textContent=months[i];const bar=document.createElement('div');bar.style.cssText=`height:.55em;width:${value/600*100}%;background:#63b8df;border-radius:3px`;const n=document.createElement('span');n.textContent=value.toFixed(1)+' mm';row.append(name,bar,n);chart.append(row);});
  const water=section.querySelector('[data-water]')!;water.textContent=area.value===''||!area.checkValidity()?'Enter a valid nonnegative area.':`Normal gross precipitation over this area: ${precipitationVolumeL(m.rainMm,Number(area.value)).toLocaleString(undefined,{maximumFractionDigits:0})} L in selected month (prior to losses).`;
  section.querySelector<HTMLAnchorElement>('[data-source]')!.href=s.source;
 }
 station.addEventListener('change',render);month.addEventListener('change',render);area.addEventListener('input',render);render();return ()=>section.remove();
}
