// Source-verified aggregate PSA counts. Keep the sample and census denominators separate.
export const householdSource={title:'PSA 2024 POPCEN household counts — Table C',url:'https://rssomimaropa.psa.gov.ph/system/files/attachment-dir/SR%202026-057%20Statistical%20Tables.pdf#page=3',release:'2026-07-21',date:'2024-07-01',license:'CC BY 4.0 (PSA; unless stated otherwise)',basis:'Official 2024 population census'} as const;
export const internetSource={title:'PSA 2020 CPH household internet access — Table A',url:'https://rssomimaropa.psa.gov.ph/system/files/attachment-dir/SR%202024-39%20Table%20A.pdf',release:'2024-05-13',date:'2020-05-01',license:'CC BY 4.0 (PSA; unless stated otherwise)',basis:'Published 20% household sample estimates; details may not add up because of rounding; multiple connection types possible'} as const;
// ID, 2024 total inhabitants, household population, household count, published average household size.
const households=[
 ['palawan-province',968795,966836,246439,3.9],['puerto-princesa',316384,310494,82828,3.7],
 ['aborlan',39972,39971,10291,3.9],['agutaya',13351,13335,3330,4.0],['araceli',14554,14553,3780,3.9],
 ['balabac',42662,42615,9799,4.3],['bataraza',87384,87210,22185,3.9],['brooke-s-point',76715,76374,20122,3.8],
 ['busuanga',26974,26967,7040,3.8],['cagayancillo',7164,7156,1310,5.5],['coron',69439,69222,16883,4.1],
 ['culion',23985,23883,6451,3.7],['cuyo',24702,24263,5724,4.2],['dumaran',23795,23795,5898,4.0],
 ['el-nido',51367,51212,13856,3.7],['kalayaan',406,292,97,3.0],['linapacan',16782,16782,4212,4.0],
 ['magsaysay',13273,13273,3238,4.1],['narra',80572,80518,20842,3.9],['quezon',68532,68465,16826,4.1],
 ['rizal',59040,59038,14903,4.0],['roxas',69729,69686,18319,3.8],['san-vicente',33768,33687,8965,3.8],
 ['sofronio-espanola',39371,39344,9840,4.0],['taytay',85258,85195,22528,3.8]
] as const;
// ID, sample-estimate household denominator, at-least-one internet connection, wired, wireless, satellite, mobile.
// A source dash remains null, never silently zero.
const internet=[
 ['palawan-province',230809,87031,4329,2110,5172,79884],['puerto-princesa',82100,49039,8856,2501,3018,41225],
 ['aborlan',9715,4372,296,268,111,4010],['agutaya',3174,1622,5,15,114,1556],['araceli',3504,988,34,4,103,935],
 ['balabac',9252,1450,40,10,163,1262],['bataraza',21293,5660,475,377,260,5049],['brooke-s-point',18478,7774,319,113,214,7317],
 ['busuanga',6397,3067,184,43,497,2530],['cagayancillo',1367,304,159,null,11,187],['coron',16482,9323,369,172,351,8973],
 ['culion',5651,2183,19,19,96,2139],['cuyo',5482,2127,110,42,218,1769],['dumaran',5714,1415,15,5,735,710],
 ['el-nido',12632,5500,275,132,393,5149],['kalayaan',35,6,null,null,null,6],['linapacan',3847,1595,6,5,137,1474],
 ['magsaysay',2971,1395,5,null,5,1390],['narra',19511,10257,807,348,180,9564],['quezon',16206,6088,274,190,391,5581],
 ['rizal',14027,3156,30,5,673,2473],['roxas',17285,6289,412,166,153,5966],['san-vicente',8387,4204,103,48,74,4105],
 ['sofronio-espanola',9918,2525,127,55,180,2277],['taytay',19481,5730,264,94,113,5462]
] as const;
export function householdAccess(areaId:string,population:number,asOf:string){
 const h=households.find(r=>r[0]===areaId),i=internet.find(r=>r[0]===areaId);
 if(asOf!==householdSource.date||!h||h[1]!==population||!i)return null;
 return {householdPopulation:h[2],households2024:h[3],averageSize:h[4],internetDenominator2020:i[1],internetHouseholds2020:i[2],internetPercent2020:100*i[2]/i[1],wired:i[3],wireless:i[4],satellite:i[5],mobile:i[6]};
}
export function mountHouseholdAccess(parent:HTMLElement,selector:HTMLSelectElement,areas:readonly {id:string;name:string;value:number}[],asOf:string){
 const details=document.createElement('details'),title=document.createElement('summary');title.textContent='Households & historical internet access';details.append(title);
 const out=document.createElement('div');details.append(out);
 const fmt=(n:number|null)=>n===null?'Not reported':n.toLocaleString('en-PH');
 const add=(tag:string,text:string)=>{const el=document.createElement(tag);el.textContent=text;out.append(el);return el;};
 function update(){out.replaceChildren();const matches=areas.filter(a=>a.id===selector.value);const a=matches.length===1?matches[0]:null;const data=a?householdAccess(a.id,a.value,asOf):null;if(!a||!data){add('p','No matching reporting area; no substituted values.');return}add('h4',a.name);
 add('p','2024 census: '+fmt(data.households2024)+' households · '+fmt(data.householdPopulation)+' residents in households · '+data.averageSize.toFixed(1)+' people per household (published rounded average).');
 add('p','2020 household sample: '+fmt(data.internetHouseholds2020)+' of '+fmt(data.internetDenominator2020)+' estimated households with a connection ('+data.internetPercent2020.toFixed(1)+'%, calculated from Table A).');
 add('p','Reported 2020 connection type counts: wired '+fmt(data.wired)+' · fixed wireless '+fmt(data.wireless)+' · satellite '+fmt(data.satellite)+' · mobile '+fmt(data.mobile)+'.');
 add('p','The 2020 denominator comes from the 20% household sample release, not the 2024 household census. Multiple connection types possible; do not sum. Wired combines DSL, cable, fiber and other technology. Not current fiber/cellular coverage, speed, reliability or individual network access.').className='muted';
 for(const source of [householdSource,internetSource]){const p=add('p','');const link=document.createElement('a');link.href=source.url;link.target='_blank';link.rel='noopener noreferrer';link.textContent=source.title;p.append(link,' · '+source.release+' · '+source.license);}
 }
 selector.addEventListener('change',update);update();parent.append(details);return ()=>{selector.removeEventListener('change',update);details.remove()};
}
