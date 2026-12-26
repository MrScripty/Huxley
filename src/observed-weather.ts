import {mountAirportWeather} from './airport-weather.ts';
// Official public WMO-core station snapshot; browser requests only own static artifact.
export const stationPolicy='https://wmo.int/wmo-unified-data-policy';
const fields={air_temperature:{label:'Air temperature',unit:'Celsius',min:-273.15,max:80},dewpoint_temperature:{label:'Dew point',unit:'Celsius',min:-273.15,max:80},relative_humidity:{label:'Relative humidity',unit:'%',min:0,max:100},pressure_reduced_to_mean_sea_level:{label:'Sea-level pressure',unit:'hPa',min:800,max:1100},horizontal_visibility:{label:'Visibility',unit:'m',min:0,max:100000}} as const;
type Field=keyof typeof fields;
export type StationReading={label:string;value:number;unit:string;recordId:string};
export type StationSnapshot={source:string;observedAt:string;retrievedAt:string;readings:StationReading[];reportId:string;sha256:string;latitude:number;longitude:number};
const record=(x:unknown):Record<string,unknown>=>{if(x===null||typeof x!=='object'||Array.isArray(x))throw Error('Invalid station snapshot');return x as Record<string,unknown>};
const time=(x:unknown):number=>{if(typeof x!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(x)||!Number.isFinite(Date.parse(x))||new Date(x).toISOString().replace('.000','')!==x)throw Error('Invalid UTC station time');return Date.parse(x)};
export function parseStationSnapshot(value:unknown):StationSnapshot{
 const p=record(value),observed=time(p.observedAtUtc),retrieved=time(p.retrievedAtUtc);
 if(p.schema!==1||p.stationId!=='0-20000-0-98618'||p.stationName!=='Puerto Princesa'||p.publisher!=='PAGASA WIS2'||p.dataPolicy!=='WMO core, free and unrestricted'||observed>retrieved+300000)throw Error('Invalid source identity/time');
 if(typeof p.latitude!=='number'||typeof p.longitude!=='number'||!Number.isFinite(p.latitude)||!Number.isFinite(p.longitude)||Math.abs(p.latitude-9.74013)>.05||Math.abs(p.longitude-118.75861)>.05)throw Error('Unverified station coordinates');
 if(typeof p.reportId!=='string'||!/^0-20000-0-98618-\d{12}$/.test(p.reportId)||typeof p.responseSha256!=='string'||! /^[a-f0-9]{64}$/.test(p.responseSha256))throw Error('Invalid station provenance');
 if(typeof p.sourceUrl!=='string')throw Error('Missing station query source');
 const url=new URL(p.sourceUrl);
 if(url.origin!=='https://wis.pagasa.dost.gov.ph'||url.pathname!=='/oapi/collections/urn:wmo:md:ph-pagasa:core.surface-based-observations.synop/items'||url.searchParams.get('wigos_station_identifier')!==p.stationId)throw Error('Unverified station source');
 const raw=record(p.readings);const readings:StationReading[]=[];
 for(const [k,field] of Object.entries(fields) as [Field,typeof fields[Field]][]){if(!(k in raw))continue;const r=record(raw[k]);if(typeof r.value!=='number'||!Number.isFinite(r.value)||r.value<field.min||r.value>field.max||r.unit!==field.unit||typeof r.recordId!=='string'||!r.recordId.startsWith(p.reportId+'-'))throw Error('Invalid station field or provenance');readings.push({label:field.label,value:r.value,unit:field.unit==='Celsius'?'°C':field.unit,recordId:r.recordId})}
 if(!readings.length)throw Error('No accepted station readings');
 return {source:url.href,observedAt:p.observedAtUtc as string,retrievedAt:p.retrievedAtUtc as string,readings,reportId:p.reportId,sha256:p.responseSha256,latitude:p.latitude,longitude:p.longitude};
}
export function stationAgeLabel(s:StationSnapshot,now=Date.now()){
 const age=now-Date.parse(s.observedAt);if(!Number.isFinite(age)||age<0)return 'Time uncertain';
 return (age>=6*3600000?'Historical / stale station snapshot':'Dated station snapshot')+' · '+(age/3600000).toFixed(1)+' h old';
}
export function attachObservedWeather(container:HTMLElement){
 const section=document.createElement('section'),title=document.createElement('h3');title.textContent='Observed station weather (PAGASA)';
 const note=document.createElement('p');note.textContent='A fixed Puerto Princesa station snapshot, not the selected map point, weather model or live alert feed. Manually refreshed publication; no forecast or safety decision.';
 const output=document.createElement('div');output.setAttribute('role','status');output.textContent='Loading dated station snapshot…';
 const policy=document.createElement('a');policy.href=stationPolicy;policy.textContent='WMO core data policy';policy.rel='noopener noreferrer';policy.target='_blank';
 section.append(title,note,output,policy);container.append(section);
 const disposeAirport=mountAirportWeather(container);
 let current:StationSnapshot|undefined,timer:ReturnType<typeof setInterval>|undefined;const controller=new AbortController();
 function render(){if(!current)return;const s=current;output.replaceChildren();const p=document.createElement('p');p.textContent=stationAgeLabel(s)+' • observed '+s.observedAt+' • retrieved '+s.retrievedAt+' • station '+s.latitude+', '+s.longitude;output.append(p);const list=document.createElement('ul');for(const r of s.readings){const li=document.createElement('li');li.textContent=r.label+': '+r.value.toLocaleString()+' '+r.unit;list.append(li)}output.append(list);const a=document.createElement('a');a.href=s.source;a.textContent='Official PAGASA WIS2 source and date query';a.target='_blank';a.rel='noopener noreferrer';output.append(a)}
 fetch(new URL('./data/pagasa-station-observation.json',document.baseURI),{signal:AbortSignal.any([controller.signal,AbortSignal.timeout(5000)])}).then(response=>{if(!response.ok)throw Error('HTTP '+response.status);return response.json()}).then(raw=>{if(controller.signal.aborted)return;current=parseStationSnapshot(raw);render();timer=setInterval(render,60000)}).catch(()=>{if(!controller.signal.aborted)output.textContent='Dated station snapshot unavailable; no observed current conditions inferred.'});
 return ()=>{disposeAirport();controller.abort();if(timer!==undefined)clearInterval(timer);section.remove()};
}
