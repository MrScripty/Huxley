export type FlightPoint={lng:number;lat:number};
export type FlightGround=(point:FlightPoint)=>number|null;
export const flightDefaults={minAglM:35,maxAglM:3000,defaultAglM:200,verticalMps:35,lookAheadPitch:58} as const;
export const flightNotice='Virtual terrain-relative flight only. Altitude is relative to sampled DEM, not aviation navigation, clearance or terrain-avoidance certification. Incomplete terrain pauses motion; unsampled features and buildings may be higher.';
const R=6371008.8,rad=Math.PI/180,deg=180/Math.PI;
const bounded=(n:number,min:number,max:number)=>Math.min(max,Math.max(min,n));
export function changeFlightAltitude(currentM:number,vertical:number,dt:number){
 if(![currentM,vertical,dt].every(Number.isFinite)||dt<0)throw Error('Invalid altitude control');
 return bounded(currentM+bounded(vertical,-1,1)*flightDefaults.verticalMps*Math.min(.06,dt),flightDefaults.minAglM,flightDefaults.maxAglM);
}
export function altitudeKey(held:ReadonlySet<string>){return Number(held.has('r'))-Number(held.has('f'));}
function destination(p:FlightPoint,bearing:number,meters:number):FlightPoint{
 const a=meters/R,b=bearing*rad,lat=p.lat*rad,lng=p.lng*rad;
 const nextLat=Math.asin(Math.sin(lat)*Math.cos(a)+Math.cos(lat)*Math.sin(a)*Math.cos(b));
 const nextLng=lng+Math.atan2(Math.sin(b)*Math.sin(a)*Math.cos(lat),Math.cos(a)-Math.sin(lat)*Math.sin(nextLat));
 return {lat:nextLat*deg,lng:((nextLng*deg+540)%360)-180};
}
export type FlightCamera={status:'ready';cameraAltM:number;target:FlightPoint;targetElevationM:number;targetDistanceM:number;actualAglM:number}|{status:'unknown';reason:string};
/** Check sparse clearance samples across the view corridor. A missing sample must not turn into sea level.
 * Keeps actual pitch approximate; not a line-of-sight shadow, ray-cast or collision detector. */
export function planFlightCamera(point:FlightPoint,bearing:number,desiredAglM:number,ground:FlightGround):FlightCamera{
 if(!Number.isFinite(bearing)||!Number.isFinite(desiredAglM))return {status:'unknown',reason:'Invalid virtual camera position.'};
 const agl=bounded(desiredAglM,flightDefaults.minAglM,flightDefaults.maxAglM);
 const surface=ground(point);
 if(surface===null||!Number.isFinite(surface))return {status:'unknown',reason:'Terrain under flight camera unavailable.'};
 const range=agl*Math.tan(flightDefaults.lookAheadPitch*rad);
 const target=destination(point,bearing,range);
 const divisions=Math.max(1,Math.min(16,Math.ceil(range/120)));
 let corridorMax=surface,targetElevation=surface;
 for(let i=1;i<=divisions;i++){
  const p=i===divisions?target:destination(point,bearing,range*i/divisions),h=ground(p);
  if(h===null||!Number.isFinite(h))return {status:'unknown',reason:'Terrain ahead unavailable; flight camera paused.'};
  corridorMax=Math.max(corridorMax,h);if(i===divisions)targetElevation=h;
 }
 const cameraAlt=Math.max(surface+agl,corridorMax+Math.min(agl/2,100));
 return {status:'ready',cameraAltM:cameraAlt,target,targetElevationM:targetElevation,targetDistanceM:range,actualAglM:cameraAlt-surface};
}
