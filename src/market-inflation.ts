// PSA Retail Price Survey, 2026-SR-047 (reported reference in both source releases).
// These are year-on-year CPI inflation percentages, not pesos or price levels.
export const inflationRelease = {
 released:'2026-12-10', current:'2026-11', previous:'2026-10', population:'All income households', source:'Philippine Statistics Authority — Palawan Provincial Statistical Office',
 license:'CC BY 4.0', licenseUrl:'https://rssomimaropa.psa.gov.ph/terms-use',
 provinceUrl:'https://rssomimaropa.psa.gov.ph/content/november-2026-summary-inflation-report-all-income-households-palawan',
 cityUrl:'https://rssomimaropa.psa.gov.ph/content/november-2026-summary-inflation-report-all-income-households-city-puerto-princesa',
} as const;
export const inflationRows = [
 ['All items',6.3,6.2,5.0,4.2],
 ['Food and non-alcoholic beverages',5.2,5.5,5.6,4.2],
 ['Alcohol and tobacco',3.5,4.9,6.2,6.3],
 ['Clothing and footwear',3.5,3.8,2.2,2.5],
 ['Housing, water, electricity, gas and other fuels',4.5,4.7,-0.8,-0.6],
 ['Furnishings and household maintenance',4.3,4.2,1.9,2.6],
 ['Health',5.9,4.8,3.0,3.4],
 ['Transport',25.1,19.6,22.4,16.9],
 ['Information and communication',11.3,12.3,15.6,15.6],
 ['Recreation, sport and culture',3.7,3.7,-0.5,-0.3],
 ['Education services',3.4,3.4,-1.0,-1.0],
 ['Restaurants and accommodation',4.6,5.4,4.2,4.9],
 ['Financial services',0,0,0,0],
 ['Personal care and miscellaneous goods/services',5.1,5.3,3.5,4.1],
 ['Food only (subgroup)',5.6,6.0,5.8,4.2],
] as const;
export type InflationArea='palawan-province'|'puerto-princesa';
export function inflationForArea(area:InflationArea|string){
 if(area!=='palawan-province'&&area!=='puerto-princesa')return null;
 const offset=area==='palawan-province'?1:3;
 return inflationRows.map(row=>({category:row[0],october:row[offset] as number,november:row[offset+1] as number}));
}
export function attachMarketInflation(container:HTMLElement){
 const details=document.createElement('details'),summary=document.createElement('summary');
 summary.textContent='Consumer-price pressures · November 2026';details.append(summary);
 const note=document.createElement('p');note.className='muted';note.textContent='All-income household year-on-year CPI inflation. Separate Palawan province (excludes Puerto Princesa) and Puerto Princesa HUC. Rates compare each month against the same month a year earlier, not against the previous month. No price levels, spending, demand, wages, profitability, or municipal estimate. Snapshot released 10 December 2026; not real-time.';details.append(note);
 const headlines=document.createElement('p');headlines.textContent='Headline: Palawan province 6.2% · Puerto Princesa HUC 4.2% (November 2026)';details.append(headlines);
 const selector=document.createElement('select');selector.setAttribute('aria-label','Consumer price reporting area');for(const [id,label] of [['palawan-province','Palawan province (excludes PPC)'],['puerto-princesa','Puerto Princesa HUC']]){const option=document.createElement('option');option.value=id;option.textContent=label;selector.append(option)}details.append(selector);
 const output=document.createElement('div');details.append(output);
 const format=(rate:number)=>rate.toFixed(1)+'%';
 function update(){const rows=inflationForArea(selector.value);output.replaceChildren();if(!rows)return;const table=document.createElement('table');const caption=document.createElement('caption');caption.textContent='Annual CPI changes (%)';table.append(caption);const header=table.insertRow();for(const label of ['Category','Oct 2026','Nov 2026']){const th=document.createElement('th');th.scope='col';th.textContent=label;header.append(th)}for(const row of rows){const tr=table.insertRow();for(const value of [row.category,format(row.october),format(row.november)])tr.insertCell().textContent=value}output.append(table);const credit=document.createElement('p');credit.className='muted';credit.textContent=inflationRelease.source+' · ';for(const [label,url] of [['Official release',selector.value==='palawan-province'?inflationRelease.provinceUrl:inflationRelease.cityUrl],['CC BY 4.0',inflationRelease.licenseUrl]]){const a=document.createElement('a');a.href=url;a.rel='noopener noreferrer';a.target='_blank';a.textContent=label;credit.append(a,' · ')}output.append(credit)}
 selector.addEventListener('change',update);update();container.append(details);
}
