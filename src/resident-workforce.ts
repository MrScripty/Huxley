/** PSA 2020 census sample, published April 2025. Source numbers from Tables A and D.
 * Administrative IDs are the existing Huxley crosswalk, not geographic allocation.
 * '-' entries retained as null rather than interpreted as a count of zero. */
export const workforceSources={
 province:{title:'PSA 2025-SR-36, Palawan',released:'2025-04-08',url:'https://rssomimaropa.psa.gov.ph/content/gainful-workers-palawan-2020-census-population-and-housing',tables:'https://rssomimaropa.psa.gov.ph/system/files/attachment-dir/SR%202025-36%20Statistical%20Tables.pdf'},
 city:{title:'PSA 2025-SR-37, Puerto Princesa City',released:'2025-04-10',url:'https://rssomimaropa.psa.gov.ph/statistics/cph/node/1684059099',tables:'https://rssomimaropa.psa.gov.ph/system/files/attachment-dir/SR%202025-37%20Statistical%20Tables.pdf'},
 terms:'https://rssomimaropa.psa.gov.ph/terms-use',license:'CC BY 4.0'
} as const
export const workforceReference='2020 Census of Population and Housing; activity in preceding 12 months; estimates based on a 20% household sample. Published 2025.'
export const workforceLimitation='Resident gainful activity is not the labor-force employment or unemployment rate, number of jobs physically located in an area, vacancies, or 2023 listed operating-establishment employees. Published totals and components may differ through rounding. A source dash is not interpreted as zero.'
type WorkforceRow=readonly [areaId:string,householdPopulation15Plus:number,gainful:number,agriculture:number,industry:number,services:number,notReported:number|null]
export const workforceRows:readonly WorkforceRow[]=[
 ['palawan-province',613692,307718,165294,38188,103577,658],
 ['puerto-princesa',216515,115712,16348,19036,80018,309],
 ['aborlan',25927,12317,6000,1881,4381,54],
 ['agutaya',8575,4545,3517,333,690,5],
 ['araceli',9701,4495,3299,330,865,null],
 ['balabac',25261,12962,10725,491,1691,55],
 ['bataraza',52160,28885,15243,5529,8033,79],
 ['brooke-s-point',48783,24019,12813,2665,8476,65],
 ['busuanga',17034,8915,4108,1458,3343,6],
 ['cagayancillo',5111,2196,1327,255,614,null],
 ['coron',42886,23034,8687,3309,11017,20],
 ['cuyo',16408,7240,3295,969,2970,6],
 ['dumaran',15461,6868,4702,441,1726,null],
 ['el-nido',33582,17967,6733,2444,8764,25],
 ['linapacan',10498,4947,3803,215,918,12],
 ['magsaysay',9010,4429,2495,593,1340,null],
 ['narra',52815,27538,10895,4136,12482,25],
 ['quezon',42093,21436,12514,2150,6707,65],
 ['roxas',47232,24198,10978,3618,9552,49],
 ['san-vicente',22127,10801,5440,1417,3933,11],
 ['taytay',54127,24776,15050,2597,7058,71],
 ['kalayaan',63,56,2,11,43,null],
 ['culion',15520,7960,3773,1209,2974,4],
 ['rizal',34146,16533,12573,931,2973,56],
 ['sofronio-espanola',25172,11601,7321,1204,3027,50]
]
export function describeResidentWorkforce(areaId:string){
 const found=workforceRows.filter(r=>r[0]===areaId);
 if(found.length!==1)return null;
 const [id,population,gainful,...counts]=found[0];
 const labels=['Agriculture, forestry and fishing','Industry','Services','Industry not reported'];
 return {id,population,gainful,rate:population>0?gainful/population*100:null,sectors:counts.map((count,i)=>({label:labels[i],count,percent:count!==null&&gainful>0?count/gainful*100:null})),source:id==='puerto-princesa'?workforceSources.city:workforceSources.province};
}
export function mountResidentWorkforce(parent:HTMLElement,primary:HTMLSelectElement){
 const details=document.createElement('details');const title=document.createElement('summary');title.textContent='Resident workforce • 2020';details.append(title);parent.append(details);
 const note=document.createElement('p');note.className='muted';note.textContent=workforceReference+' '+workforceLimitation;details.append(note);
 const result=document.createElement('div');result.setAttribute('aria-live','polite');details.append(result);
 const count=(v:number)=>v.toLocaleString('en-PH');const pct=(v:number)=>v.toFixed(1)+'%';
 function append(tag:string,text:string){const n=document.createElement(tag);n.textContent=text;result.append(n);return n;}
 function render(){
  result.replaceChildren();const data=describeResidentWorkforce(primary.value);if(!data){append('p','No exact resident workforce reporting area selected.');return;}
  append('strong',primary.selectedOptions[0]?.textContent??data.id);
  append('p',count(data.gainful)+' of '+count(data.population)+' estimated household residents aged 15+ reported gainful activity ('+(data.rate===null?'unavailable':pct(data.rate))+').');
  for(const sector of data.sectors)append('p',sector.label+': '+(sector.count===null?'Source dash — count not stated':count(sector.count)+' ('+pct(sector.percent!)+')'));
  const link=append('a',data.source.title+' • '+data.source.released+' • Tables A/C/D');link.setAttribute('href',data.source.tables);link.setAttribute('target','_blank');link.setAttribute('rel','noopener noreferrer');
  const attribution=append('a','PSA data terms • CC BY 4.0');attribution.setAttribute('href',workforceSources.terms);attribution.setAttribute('target','_blank');attribution.setAttribute('rel','noopener noreferrer');
 }
 primary.addEventListener('change',render);render();
 return ()=>{primary.removeEventListener('change',render);details.remove()};
}
