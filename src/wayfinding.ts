import type {Map as GLMap} from 'maplibre-gl';
import type {Geometry,Position} from 'geojson';
export type GroundPoint={lng:number;lat:number};
export type GroundObstacle={geometry:Geometry;kind:'building'|'water'};
type GroundResult={status:'clear'|'blocked'|'unknown';reason:string};
const XY=(p:GroundPoint):[number,number]=>[p.lng,p.lat];
const cross=(a:Position,b:Position,c:Position)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const near=(v:number)=>Math.abs(v)<1e-13;
const on=(a:Position,b:Position,c:Position)=>near(cross(a,b,c)) && c[0]>=Math.min(a[0],b[0])-1e-12&&c[0]<=Math.max(a[0],b[0])+1e-12&&c[1]>=Math.min(a[1],b[1])-1e-12&&c[1]<=Math.max(a[1],b[1])+1e-12;
function intersects(a:Position,b:Position,c:Position,d:Position){
 const ca=cross(a,b,c),da=cross(a,b,d),ac=cross(c,d,a),bc=cross(c,d,b);
 return (ca*da<0&&ac*bc<0)||on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b);
}
function ringContains(p:Position,ring:Position[]){
 let inside=false;
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const a=ring[i],b=ring[j];
  if(on(a,b,p))return true;
  if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside;
 }
 return inside;
}
const solid=(p:Position,poly:Position[][])=>ringContains(p,poly[0])&&!poly.slice(1).some(r=>ringContains(p,r));
function polygons(g:Geometry){return g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[];}
/** A local map-space segment check, never a proof that a path is safe or accessible. */
export function segmentBlocked(from:GroundPoint,to:GroundPoint,obstacles:readonly GroundObstacle[]):GroundObstacle['kind']|null{
 const a=XY(from),b=XY(to);
 for(const obstacle of obstacles) for(const poly of polygons(obstacle.geometry)){
  if(!poly.length||poly[0].length<3)continue;
  const outer=poly[0];
  if(outer.every(p=>p[0]<Math.min(a[0],b[0]))||outer.every(p=>p[0]>Math.max(a[0],b[0]))||outer.every(p=>p[1]<Math.min(a[1],b[1]))||outer.every(p=>p[1]>Math.max(a[1],b[1])))continue;
  // Allow a walker initialized inside a mapped polygon to leave, not pass deeper into it.
  if(solid(a,poly)&&!solid(b,poly))continue;
  if(solid(a,poly)||solid(b,poly))return obstacle.kind;
  for(const ring of poly)for(let i=0,j=ring.length-1;i<ring.length;j=i++)if(intersects(a,b,ring[j],ring[i]))return obstacle.kind;
 }
 return null;
}
export function groundStep(from:GroundPoint,to:GroundPoint,obstacles:readonly GroundObstacle[],loaded:boolean):GroundResult{
 if(!loaded)return {status:'unknown',reason:'Waiting for local geographic features; mapped obstacles are not yet available.'};
 const kind=segmentBlocked(from,to,obstacles);
 if(kind)return {status:'blocked',reason:kind==='building'?'A mapped building footprint blocks the walking path.':'Mapped surface water blocks the walking path.'};
 return {status:'clear',reason:'No loaded mapped footprint crosses the walking segment. This does not establish access or safe terrain.'};
}
const obstacleCache=new WeakMap<GLMap,{data:GroundObstacle[];until:number}>();
export function loadedGroundObstacles(map:GLMap):GroundObstacle[]|null{
 const style=map.getStyle(),buildings=style.layers?.find(l=>'source-layer' in l&&l['source-layer']==='building'&&'source' in l);
 const water=style.layers?.find(l=>'source-layer' in l&&l['source-layer']==='water'&&'source' in l);
 if(!buildings||!water||!('source' in buildings)||!('source' in water))return null;
 // Loaded tiles rather than filtered by presentation layer visibility.
 if(!map.isSourceLoaded(buildings.source)||!map.isSourceLoaded(water.source))return null;
 const previous=obstacleCache.get(map);
 if(previous&&previous.until>Date.now())return previous.data;
 const data:GroundObstacle[]=[];
 try {
  for(const [source,sourceLayer,kind] of [[buildings.source,'building','building'],[water.source,'water','water']] as const){
   for(const f of map.querySourceFeatures(source,{sourceLayer}))if(f.geometry.type==='Polygon'||f.geometry.type==='MultiPolygon')data.push({geometry:f.geometry,kind});
  }
 }catch{return null;}
 obstacleCache.set(map,{data,until:Date.now()+100});
 return data;
}

export function mapGroundStep(map:GLMap,from:GroundPoint,to:GroundPoint):GroundResult{
 const obstacles=loadedGroundObstacles(map);return groundStep(from,to,obstacles??[],obstacles!==null);
}
