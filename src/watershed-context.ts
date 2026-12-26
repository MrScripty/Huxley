/** Published catchment area totals, not geometry, supply or a current survey.
 * Cacal, Mehboob & Bañares, Earth 2024, Table 1 (CC BY 4.0).
 * Values transcribed; shares and sorting computed by Huxley. Survey year is unreported.
 */
export const watershedSource={title:'Cacal, Mehboob & Bañares (2024), Earth 5(4), Table 1',url:'https://doi.org/10.3390/earth5040047',license:'https://creativecommons.org/licenses/by/4.0/',published:'25 November 2024',surveyYear:null};
export const puertoPrincesaWatershedTotalHa=115610;
export const puertoPrincesaWatersheds=[
 {name:'Babuyan',hectares:28786},{name:'Montible',hectares:23156},{name:'Langogan',hectares:16292},{name:'Inagawan',hectares:14592},{name:'Bacungan',hectares:11343},
 {name:'Sabang',hectares:1674},{name:'Cabayugan',hectares:3814},{name:'Irawan',hectares:3679},{name:'Tanabag',hectares:5622},{name:'Concepcion',hectares:4225},{name:'Bahile',hectares:2427}
] as const;
export function watershedShares(){
 const total=puertoPrincesaWatersheds.reduce((sum,river)=>sum+river.hectares,0);
 if(total!==puertoPrincesaWatershedTotalHa)throw Error('Watershed total does not reconcile to source');
 return puertoPrincesaWatersheds.map(r=>({...r,share:100*r.hectares/total})).sort((a,b)=>b.hectares-a.hectares);
}
export function mountWatershedContext(container:HTMLElement){
 const box=document.createElement('div');box.className='callout';
 box.innerHTML='<h3>Freshwater catchments — Puerto Princesa City</h3><p>Historical published catchment areas for 11 city river basins (five larger, six smaller). Not the entire island or a mapped basin boundary. Watershed area does not measure flow, water availability, treatment, storage, extraction rights or drinking-water safety.</p><p>Reported total: <strong>115,610 ha</strong> (1,156.10 km²).</p><details><summary>Compare 11 reported basins</summary><div data-watershed-list></div></details><p>Article published 25 November 2024; underlying boundary-survey year not reported. Huxley computes area shares from the published hectare entries and sorts largest first. Source: <a href="'+watershedSource.url+'" target="_blank" rel="noopener noreferrer">'+watershedSource.title+'</a> · <a href="'+watershedSource.license+'" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>. Underlying streamflow data are available from study authors on request, not included in Huxley.</p>';
 const list=box.querySelector<HTMLElement>('[data-watershed-list]')!;
 for(const river of watershedShares()){
  const row=document.createElement('div');row.textContent=`${river.name} River · ${river.hectares.toLocaleString('en')} ha · ${river.share.toFixed(2)}% of reported catchment area`;list.append(row);
 }
 container.append(box);
}
