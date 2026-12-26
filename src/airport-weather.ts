/** Fixed airport observation via Iowa Environmental Mesonet, public domain. */
export const airportEndpoint='https://mesonet.agron.iastate.edu/json/current.py?station=RPVP&network=PH__ASOS';
export const airportStationUrl='https://mesonet.agron.iastate.edu/sites/site.php?network=PH__ASOS&station=RPVP';
export const airportTerms='https://mesonet.agron.iastate.edu/disclaimer.php';
export const airportRefreshMs=15*60_000,airportStaleMs=2*60*60_000;
type AirportReading={label:string;value:string};
export type AirportObservation={observedAt:string;generatedAt:string;receivedAt:number;raw:string;readings:AirportReading[]};
function record(x:unknown):Record<string,unknown>{if(!x||typeof x!=='object'||Array.isArray(x))throw Error('Invalid observation');return x as Record<string,unknown>}
function utc(x:unknown){if(typeof x!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(x)||!Number.isFinite(Date.parse(x))||new Date(x).toISOString().replace('.000','')!==x)throw Error('Invalid UTC time');return x}
function numeric(x:unknown,min:number,max:number){if(x==null)return null;if(typeof x!=='number'||!Number.isFinite(x)||x<min||x>max)throw Error('Invalid observation value');return x}
export function parseAirportObservation(input:unknown,receivedAt=Date.now()):AirportObservation{
 const root=record(input),r=record(root.last_ob);
 if(root.id!=='RPVP'||root.network!=='PH__ASOS')throw Error('Unexpected station');
 const observedAt=utc(r.utc_valid),generatedAt=utc(root.generated_at);
 const obs=Date.parse(observedAt),gen=Date.parse(generatedAt);
 if(!Number.isFinite(receivedAt)||gen>receivedAt+300000||obs>gen+300000||obs>receivedAt+300000)throw Error('Inconsistent observation time');
 if(typeof r.raw!=='string'||r.raw.length>500||!/^RPVP\s+\d{6}Z(?:\s|$)/.test(r.raw))throw Error('Invalid METAR station record');
 const stamp=observedAt.slice(8,10)+observedAt.slice(11,13)+observedAt.slice(14,16)+'Z';
 if(!r.raw.startsWith('RPVP '+stamp+' '))throw Error('METAR time mismatch');
 const readings:AirportReading[]=[];
 const add=(label:string,value:number|null,unit:string,n=1)=>{if(value!==null)readings.push({label,value:value.toFixed(n)+' '+unit})};
 const c=(x:number|null)=>x===null?null:(x-32)*5/9;
 add('Air temperature',c(numeric(r['airtemp[F]'],-148,158)),'°C');
 add('Dew point',c(numeric(r['dewpointtemp[F]'],-148,158)),'°C');
 add('Wind speed',numeric(r['windspeed[kt]'],0,200),'kt');
 add('Wind from',numeric(r['winddirection[deg]'],0,360),'°',0);
 // Q is the QNH altimeter setting in hPa, not a measured mean sea level pressure.
 const q=r.raw.match(/\bQ(\d{4})\b/);const setting=q?numeric(Number(q[1]),800,1100):null;
 add('Altimeter setting (QNH)',setting,'hPa',0);
 add('Measured sea-level pressure',numeric(r['mslp[mb]'],800,1100),'hPa');
 const vis=numeric(r['visibility[mile]'],0,100);
 if(/\b9999\b/.test(r.raw))readings.push({label:'Visibility',value:'≥10 km (METAR 9999)'});
 else if(vis!==null)add('Visibility',vis*1.609344,'km');
 const sky=r['skycover[code]'],levels=r['skylevel[ft]'];
 if(Array.isArray(sky)&&Array.isArray(levels)&&sky.length<=4&&levels.length<=4)for(let i=0;i<sky.length;i++){
 const code=sky[i];if(typeof code==='string'&&['FEW','SCT','BKN','OVC','VV','CLR','SKC','NSC','NCD'].includes(code)){const h=numeric(levels[i],0,60000);readings.push({label:'Cloud layer',value:code+(h===null?'':' at '+h+' ft')})}}
 if(!readings.length)throw Error('No accepted observation fields');
 return {observedAt,generatedAt,receivedAt,raw:r.raw,readings};
}
export function airportState(ob:AirportObservation|undefined,failed:boolean,now=Date.now()){
 if(!ob)return 'Unavailable station observation';
 const age=now-Date.parse(ob.observedAt);
 if(!Number.isFinite(age)||age<0)return 'Time uncertain · last known observation';
 if(failed)return 'Refresh unavailable · last known observation · '+(age/3600000).toFixed(1)+' h old';
 return (age>=airportStaleMs?'Stale station observation':'Recent station observation')+' · '+(age/3600000).toFixed(1)+' h old';
}
export function mountAirportWeather(container:HTMLElement){
 const section=document.createElement('section');section.dataset.source='iem-rpvp';
 const h=document.createElement('h3');h.textContent='Airport observation · Puerto Princesa (RPVP)';
 const note=document.createElement('p');note.className='muted';note.textContent='Measured at the airport (9.742° N, 118.759° E), not this map point or the entire island. Latest METAR via Iowa Environmental Mesonet (Iowa State University), public domain. No inferred rain or pressure when missing; not for aviation or emergency decisions.';
 const button=document.createElement('button');button.textContent='Refresh airport observation';
 const output=document.createElement('div');output.setAttribute('role','status');output.textContent='Select Refresh airport observation to request the live station report.';
 section.append(h,note,button,output);
 for(const [url,label] of [[airportStationUrl,'IEM station metadata'],[airportEndpoint,'Latest source report'],[airportTerms,'Public-domain data terms']]){const a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.textContent=label;const p=document.createElement('p');p.append(a);section.append(p)}
 container.append(section);
 let ob:AirportObservation|undefined,failed=false,pending=false,lastAttempt=0,closed=false,started=false;
 const lifecycle=new AbortController();
 function render(){output.replaceChildren();const status=document.createElement('p');status.textContent=airportState(ob,failed);output.append(status);
 if(!ob)return;const date=document.createElement('p');date.textContent='Observed '+ob.observedAt+' · source generated '+ob.generatedAt;output.append(date);
 const list=document.createElement('ul');for(const r of ob.readings){const l=document.createElement('li');l.textContent=r.label+': '+r.value;list.append(l)}output.append(list);
 const raw=document.createElement('p');raw.textContent=ob.raw;output.append(raw);}
 async function refresh(){
 if(closed||pending||Date.now()-lastAttempt<60_000)return;
 started=true;pending=true;lastAttempt=Date.now();button.disabled=true;
 try{const r=await fetch(airportEndpoint,{signal:AbortSignal.any([lifecycle.signal,AbortSignal.timeout(12_000)])});if(!r.ok)throw Error('Station unavailable');const next=parseAirportObservation(await r.json());
 if(closed)return;if(ob&&Date.parse(next.observedAt)<Date.parse(ob.observedAt))throw Error('Station time regressed');
 ob=next;failed=false;
 }catch{if(!closed)failed=true}
 finally{pending=false;if(!closed){render();setTimeout(()=>{if(!closed)button.disabled=false},Math.max(0,60_000-(Date.now()-lastAttempt)));}}
 }
 button.addEventListener('click',refresh);
 const timer=setInterval(()=>{if(started&&!document.hidden)void refresh()},airportRefreshMs);
 const ageTimer=setInterval(()=>{if(started&&!pending)render()},60_000);
 return ()=>{closed=true;lifecycle.abort();clearInterval(timer);clearInterval(ageTimer);section.remove()};
}
