import type {Map as GLMap} from 'maplibre-gl';
import {destination,nearestSegmentPoint,type Point} from './geo.ts';
import {segmentBlocked,loadedGroundObstacles,GroundObstacleIndex,type GroundObstacle} from './wayfinding.ts';
export const WALK_SPAWN_RADIUS_M=120;
const classes=new Set(['primary','secondary','tertiary','minor','service','track','path','pedestrian']);
const permitted=(value:unknown)=>value!=='private'&&value!=='no';
export function eligibleWalkRoad(p:Record<string,unknown>):boolean{
 return classes.has(String(p.class))&&permitted(p.access)&&permitted(p.foot)&&(!p.brunnel||p.brunnel==='surface');
}
type Line=readonly (readonly number[])[];
export type WalkSpawn={point:Point;bearing:number;distanceM:number};
type SpawnResult={status:'ready';spawn:WalkSpawn}|{status:'unknown'|'unavailable';reason:string};
const rad=Math.PI/180;
function bearing(a:Point,b:Point){return Math.atan2((b.lng-a.lng)*Math.cos((a.lat+b.lat)*rad/2),b.lat-a.lat)/rad;}
const angleDiff=(a:number,b:number)=>Math.abs(((a-b+540)%360)-180);
function clear(p:Point,b:number,obstacles:GroundObstacleIndex){
 if(segmentBlocked(p,p,obstacles))return false;
 // Check an approximate camera corridor in addition to the point: 5 m behind the
 // subject for the third-person camera and 25 m ahead to avoid staring at a wall.
 // No claim of mapped sidewalk width, access rights, or an actual collision model.
 for(const offset of [0,90,-90,180,45,-45,135,-135]){
  const end=destination(p,b+offset,offset===0?25:offset===180?6:3);
  if(segmentBlocked(p,end,obstacles))return false;
 }
 // Three parallel rays screen walls clipping either edge of a very narrow opening.
 for(const side of [-90,90]){
  const start=destination(p,b+side,2);
  if(segmentBlocked(start,start,obstacles)||segmentBlocked(start,destination(start,b,25),obstacles))return false;
 }
 return true;
}
/** Nearest sampled eligible road-centre candidate with mapped footprint clearance.
 * The bounded sample is not a legal pedestrian route or proof of complete coverage. */
export function findWalkSpawn(origin:Point,preferredBearing:number,lines:readonly Line[],obstacles:readonly GroundObstacle[]|GroundObstacleIndex):WalkSpawn|null{
 const index=obstacles instanceof GroundObstacleIndex?obstacles:new GroundObstacleIndex(obstacles);
 let best:WalkSpawn|null=null;
 for(const line of lines)for(let i=1;i<line.length;i++){
  const a={lng:line[i-1][0],lat:line[i-1][1]},b={lng:line[i][0],lat:line[i][1]};
  if(![a.lng,a.lat,b.lng,b.lat].every(Number.isFinite)||a.lng===b.lng&&a.lat===b.lat)continue;
  const near=nearestSegmentPoint(origin,a,b);if(near.distance>WALK_SPAWN_RADIUS_M)continue;
  const heading=bearing(a,b);
  for(const offset of [0,5,-5,15,-15,30,-30,60,-60,100,-100]){
   const approx=destination(near.point,heading,offset),candidate=nearestSegmentPoint(approx,a,b).point;
   const distanceM=nearestSegmentPoint(origin,candidate,candidate).distance;
   if(distanceM>WALK_SPAWN_RADIUS_M||best&&distanceM>best.distanceM+.001)continue;
   const directions=[heading,heading+180].sort((x,y)=>angleDiff(x,preferredBearing)-angleDiff(y,preferredBearing));
   for(const direction of directions){
    if(!clear(candidate,direction,index))continue;
    if(!best||distanceM<best.distanceM-.001||angleDiff(direction,preferredBearing)<angleDiff(best.bearing,preferredBearing))best={point:candidate,bearing:direction,distanceM};
    break;
   }
  }
 }
 return best;
}
/** Uses loaded vector features only. Absence of mapped obstructions is not evidence
 * of physical access; no fictitious road or arbitrary free-space fallback. */
export function mapWalkSpawn(map:GLMap,origin:Point,preferredBearing:number):SpawnResult{
 const obstacles=loadedGroundObstacles(map);
 if(!map.getSource('openmaptiles')||!map.isSourceLoaded('openmaptiles')||!obstacles)return {status:'unknown',reason:'Waiting for mapped roads, building footprints and water near the virtual walking start.'};
 const lines:Line[]=[];
 try{
  for(const f of map.querySourceFeatures('openmaptiles',{sourceLayer:'transportation'})){
   if(!eligibleWalkRoad(f.properties??{}))continue;
   if(f.geometry.type==='LineString')lines.push(f.geometry.coordinates);
   else if(f.geometry.type==='MultiLineString')lines.push(...f.geometry.coordinates);
  }
 }catch{return {status:'unknown',reason:'Mapped road features unavailable; walking start not qualified.'};}
 const spawn=findWalkSpawn(origin,preferredBearing,lines,obstacles);
 if(!spawn)return {status:'unavailable',reason:'No eligible mapped road with clear camera approach within 120 m in loaded tiles. Choose a road in view; physical access is unverified.'};
 return {status:'ready',spawn};
}
