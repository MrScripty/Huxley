import type { Point } from './geo'
export type FeedKind = 'weather'|'marine'
export type Reading = {label:string; value:number|null; unit:string}
export type Snapshot = {kind:FeedKind; requested:Point; grid:Point; gridDistanceKm:number; intervalSeconds:number|null; validAt:string; fetchedAt:string; readings:Reading[]}
type Fetcher = typeof fetch
const definitions = {
 weather:{base:'https://api.open-meteo.com/v1/forecast', fields:{temperature_2m:'Temperature',relative_humidity_2m:'Humidity',precipitation:'Precipitation',wind_speed_10m:'Wind speed',wind_direction_10m:'Wind from'}},
 marine:{base:'https://marine-api.open-meteo.com/v1/marine',fields:{wave_height:'Significant wave height',wave_direction:'Wave from',wave_period:'Wave period',sea_surface_temperature:'Sea surface temperature',ocean_current_velocity:'Current speed',ocean_current_direction:'Current towards'}}
} satisfies Record<FeedKind,{base:string;fields:Record<string,string>}>
export function feedUrl(kind:FeedKind,p:Point):URL {
 if(!Number.isFinite(p.lat)||!Number.isFinite(p.lng)||Math.abs(p.lat)>90||Math.abs(p.lng)>180)throw Error('Invalid coordinates')
 const {base,fields}=definitions[kind],u=new URL(base);
 u.search=new URLSearchParams({latitude:String(p.lat),longitude:String(p.lng),current:Object.keys(fields).join(','),timezone:'GMT',cell_selection:kind==='marine'?'sea':'land'}).toString()
 return u
}
function record(v:unknown):Record<string,unknown> {if(!v||typeof v!=='object'||Array.isArray(v)) throw Error('Malformed forecast response');return v as Record<string,unknown>}
function coordinate(v:unknown,limit:number):number {if(typeof v!=='number'||!Number.isFinite(v)||Math.abs(v)>limit)throw Error('Missing or invalid model-grid coordinate');return v}
// The forecast grid is not necessarily the user-selected point. Distance is spherical, not a local accuracy estimate.
export function modelGridDistanceKm(a:Point,b:Point):number {
 const rad=Math.PI/180,lat=(b.lat-a.lat)*rad,lon=(b.lng-a.lng)*rad;
 const h=Math.sin(lat/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin(lon/2)**2
 return 6371.0088*2*Math.asin(Math.sqrt(Math.min(1,Math.max(0,h))))
}
const valueRules:Record<string,{unit:string;min?:number;max?:number}>={
 temperature_2m:{unit:'°C',min:-273.15},
 relative_humidity_2m:{unit:'%',min:0,max:100},
 precipitation:{unit:'mm',min:0},wind_speed_10m:{unit:'km/h',min:0},wind_direction_10m:{unit:'°',min:0,max:360},
 wave_height:{unit:'m',min:0},wave_direction:{unit:'°',min:0,max:360},wave_period:{unit:'s',min:0},
 sea_surface_temperature:{unit:'°C',min:-273.15},ocean_current_velocity:{unit:'km/h',min:0},ocean_current_direction:{unit:'°',min:0,max:360}
}
export function decode(kind:FeedKind,p:Point,value:unknown,now=new Date()):Snapshot {
 const d=record(value), current=record(d.current),units=record(d.current_units)
 if(typeof current.time!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(current.time)||d.utc_offset_seconds!==0)throw Error('Unknown model valid time or timezone')
 const time=new Date(current.time+'Z');
 if(!Number.isFinite(time.getTime())||time.toISOString().slice(0,current.time.length)!==current.time)throw Error('Invalid model valid time')
 const readings=Object.entries(definitions[kind].fields).map(([key,label])=>{
 const val=current[key],unit=units[key],rule=valueRules[key];
 const valid=typeof val==='number'&&Number.isFinite(val)&&unit===rule.unit&&(rule.min===undefined||val>=rule.min)&&(rule.max===undefined||val<=rule.max);
 return {label,value:valid?val:null,unit:rule.unit}
 })
 if(readings.every(r=>r.value===null))throw Error('No model coverage returned for this point')
 const grid={lat:coordinate(d.latitude,90),lng:coordinate(d.longitude,180)};
 const interval=current.interval,intervalSeconds=units.interval==='seconds'&&typeof interval==='number'&&Number.isSafeInteger(interval)&&interval>0&&interval<=86400?interval:null;
 return {kind,requested:{...p},grid,gridDistanceKm:modelGridDistanceKm(p,grid),intervalSeconds,validAt:time.toISOString(),fetchedAt:now.toISOString(),readings}
}
export function snapshotStatus(s:Snapshot,now=Date.now()):'current interval'|'stale interval'|'future interval' {
 const age=now-Date.parse(s.validAt)
 if(age < -30*60000)return 'future interval'
 return age>2*3600000?'stale interval':'current interval'
}
// The threshold is based on modeled interval time, not the time data was downloaded.
export function nextStatusChange(s:Snapshot,now=Date.now()):number|null {
 const valid=Date.parse(s.validAt)
 if(!Number.isFinite(valid)||!Number.isFinite(now))return null
 const age=now-valid
 if(age < -30*60000)return valid-30*60000
 if(age <= 2*3600000)return valid+2*3600000+1
 return null
}
// Keep requests manual and bounded; real provider paths may take longer than 12 seconds.
export const FEED_TIMEOUT_MS=25000;
export function feedFailureLabel(err:unknown):string {
 const message=err instanceof Error&&err.name==='TimeoutError'?'Provider request timed out; no model reading was returned':err instanceof Error?err.message:'request failed';
 return 'Model unavailable: '+message+'. Retry for the selected point; provider limits or network failure may prevent retrieval.';
}
export async function requestFeed(kind:FeedKind,p:Point,signal:AbortSignal,fetcher:Fetcher=fetch):Promise<Snapshot>{
 const response=await fetcher(feedUrl(kind,p),{signal:AbortSignal.any([signal,AbortSignal.timeout(FEED_TIMEOUT_MS)])})
 if(!response.ok)throw Error('Provider HTTP '+response.status)
 return decode(kind,p,await response.json())
}
export const feedReferences=[
 {title:'Official weather warnings',url:'https://www.pagasa.dost.gov.ph/',status:'source only',detail:'PAGASA official bulletins. Not polled; check latest issue directly.'},
 {title:'Official gale warning',url:'https://www.pagasa.dost.gov.ph/marine/gale-warning',status:'source only',detail:'PAGASA warnings and maritime safety instructions. Not inferred from model waves.'},
 {title:'Historical vessel activity',url:'https://globalfishingwatch.org/platform-update/explore-global-fishing-watch-data-via-esris-arcgis-online/',status:'external historical data',detail:'Global Fishing Watch AIS-derived aggregate layers, about 96 h delayed. AIS misses non-transmitting vessels; no live individual tracking or traffic count is claimed.'},
 {title:'Electricity statistics',url:'https://doe.gov.ph/data-and-prices/energy-statistics/electric-power-industry/2025-power-statistics',status:'source only',detail:'Official DOE statistical publications; not a real-time outage or uptime feed.'},
 {title:'Telecommunications',url:'https://dict.gov.ph/',status:'source only',detail:'Government connectivity information. No validated map or provider-level uptime dataset integrated.'},
 {title:'Public cameras and water infrastructure',url:null,status:'not integrated',detail:'Requires openly licensed, authorized public aggregate/scene feeds; no private security footage or detailed infrastructure status inferred.'}
] as const
