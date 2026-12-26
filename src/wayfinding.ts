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
type Bounds={minX:number;minY:number;maxX:number;maxY:number};
type IndexedPolygon={bounds:Bounds;polygon:Position[][];kind:GroundObstacle['kind'];order:number;finite:boolean};
const GRID=.0003,MAX_CELLS=64,MAX_QUERY_CELLS=1024;
const bbox=(outer:Position[]):Bounds=>{
 let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
 for(const p of outer){minX=Math.min(minX,p[0]);minY=Math.min(minY,p[1]);maxX=Math.max(maxX,p[0]);maxY=Math.max(maxY,p[1]);}
 return {minX,minY,maxX,maxY};
};
const overlapping=(a:Bounds,b:Bounds)=>a.minX<=b.maxX&&a.maxX>=b.minX&&a.minY<=b.maxY&&a.maxY>=b.minY;
const cells=(b:Bounds)=>({x0:Math.floor(b.minX/GRID),y0:Math.floor(b.minY/GRID),x1:Math.floor(b.maxX/GRID),y1:Math.floor(b.maxY/GRID)});
function cellCount(c:ReturnType<typeof cells>){return Object.values(c).every(Number.isSafeInteger)&&c.x1>=c.x0&&c.y1>=c.y0?(c.x1-c.x0+1)*(c.y1-c.y0+1):Infinity;}
const cellKey=(x:number,y:number)=>x+':'+y;
const finiteBounds=(b:Bounds)=>Number.isFinite(b.minX)&&Number.isFinite(b.minY)&&Number.isFinite(b.maxX)&&Number.isFinite(b.maxY);
const legacyOutside=(outer:Position[],b:Bounds)=>outer.every(p=>p[0]<b.minX)||outer.every(p=>p[0]>b.maxX)||outer.every(p=>p[1]<b.minY)||outer.every(p=>p[1]>b.maxY);
function exactPolygonBlocked(a:Position,b:Position,poly:Position[][]):boolean{
 // Preserve the original behavior: permit escape from an initially
 // overlapping footprint, retain boundary contact and courtyard holes.
 if(solid(a,poly)&&!solid(b,poly))return false;
 if(solid(a,poly)||solid(b,poly))return true;
 for(const ring of poly)for(let i=0,j=ring.length-1;i<ring.length;j=i++)if(intersects(a,b,ring[j],ring[i]))return true;
 return false;
}
/** Exact loaded-polygon broad phase. A large polygon is never rasterized or
 * truncated; it is kept in the overflow list and always checked. Original
 * source/polygon order resolves simultaneous water/building collisions. */
export class GroundObstacleIndex {
 private readonly polygons:IndexedPolygon[]=[];
 private readonly grid=new Map<string,IndexedPolygon[]>();
 private readonly overflow:IndexedPolygon[]=[];
 constructor(obstacles:readonly GroundObstacle[]){
  for(const obstacle of obstacles)for(const polygon of polygons(obstacle.geometry)){
   if(!polygon.length||polygon[0].length<3)continue;
   const bounds=bbox(polygon[0]),entry={bounds,polygon,kind:obstacle.kind,order:this.polygons.length,finite:finiteBounds(bounds)};this.polygons.push(entry);
   const c=cells(bounds);if(!Number.isFinite(cellCount(c))||cellCount(c)>MAX_CELLS){this.overflow.push(entry);continue;}
   for(let x=c.x0;x<=c.x1;x++)for(let y=c.y0;y<=c.y1;y++){
    const k=cellKey(x,y),list=this.grid.get(k);if(list)list.push(entry);else this.grid.set(k,[entry]);
   }
  }
 }
 blocked(from:GroundPoint,to:GroundPoint):GroundObstacle['kind']|null{
  const a=XY(from),b=XY(to),bounds:Bounds={minX:Math.min(a[0],b[0]),maxX:Math.max(a[0],b[0]),minY:Math.min(a[1],b[1]),maxY:Math.max(a[1],b[1])};
  const c=cells(bounds),finite=finiteBounds(bounds);let candidates:Iterable<IndexedPolygon>;
  if(!Number.isFinite(cellCount(c))||cellCount(c)>MAX_QUERY_CELLS)candidates=this.polygons;
  else{
   const found=new Set(this.overflow);
   for(let x=c.x0;x<=c.x1;x++)for(let y=c.y0;y<=c.y1;y++)for(const entry of this.grid.get(cellKey(x,y))??[])found.add(entry);
   candidates=[...found].sort((x,y)=>x.order-y.order);
  }
  for(const entry of candidates){
   // Malformed outer geometry is not a false-negative broad phase; retain
   // the legacy exact test when nonfinite bounds defeat the cheap check.
   if((entry.finite&&finite?overlapping(bounds,entry.bounds):!legacyOutside(entry.polygon[0],bounds))&&exactPolygonBlocked(a,b,entry.polygon))return entry.kind;
  }
  return null;
 }
}
/** A local map-space segment check, never a proof that a path is safe or accessible. */
export function segmentBlocked(from:GroundPoint,to:GroundPoint,obstacles:readonly GroundObstacle[]|GroundObstacleIndex):GroundObstacle['kind']|null{
 if(obstacles instanceof GroundObstacleIndex)return obstacles.blocked(from,to);
 // Keep direct callers correct without retaining arbitrary mutable arrays.
 // Hot walking and spawn paths explicitly reuse a source-bound index.
 const a=XY(from),b=XY(to),bounds:Bounds={minX:Math.min(a[0],b[0]),maxX:Math.max(a[0],b[0]),minY:Math.min(a[1],b[1]),maxY:Math.max(a[1],b[1])};
 for(const obstacle of obstacles)for(const polygon of polygons(obstacle.geometry))if(polygon.length&&polygon[0].length>=3&&!legacyOutside(polygon[0],bounds)&&exactPolygonBlocked(a,b,polygon))return obstacle.kind;
 return null;
}
export function groundStep(from:GroundPoint,to:GroundPoint,obstacles:readonly GroundObstacle[]|GroundObstacleIndex,loaded:boolean):GroundResult{
 if(!loaded)return {status:'unknown',reason:'Waiting for local geographic features; mapped obstacles are not yet available.'};
 const kind=segmentBlocked(from,to,obstacles);
 if(kind)return {status:'blocked',reason:kind==='building'?'A mapped building footprint blocks the walking path.':'Mapped surface water blocks the walking path.'};
 return {status:'clear',reason:'No loaded mapped footprint crosses the walking segment. This does not establish access or safe terrain.'};
}
type CachedObstacles={data:GroundObstacle[]|null;index:GroundObstacleIndex|null;stamp:number;dirty:boolean;view:string;buildings:unknown;water:unknown;buildingSource:string;waterSource:string};
const obstacleCache=new WeakMap<GLMap,CachedObstacles>();
const MAX_AGE_MS=100;
/** Keep the existing 100ms loaded-feature refresh ceiling for the ordinary
 * one-segment walking path. Only spawn's repeated corridor checks build and
 * reuse an index. Its pose signature prevents a stale spatial snapshot on
 * re-entry of cached renderer tiles that can omit source events. */
function viewSignature(map:GLMap){const c=map.getCenter();return [c.lng,c.lat,map.getZoom(),map.getBearing(),map.getPitch()].join(':');}
function groundSnapshot(map:GLMap,now:number,forSpawn:boolean):CachedObstacles|null{
 let previous=obstacleCache.get(map);
 const style=map.getStyle(),buildings=style.layers?.find(l=>'source-layer' in l&&l['source-layer']==='building'&&'source' in l);
 const water=style.layers?.find(l=>'source-layer' in l&&l['source-layer']==='water'&&'source' in l);
 if(!buildings||!water||!('source' in buildings)||!('source' in water)){if(previous)previous.dirty=true;return null;}
 const buildingSource=buildings.source,waterSource=water.source;
 const bSource=map.getSource(buildingSource),wSource=map.getSource(waterSource);
 if(!bSource||!wSource||!map.isSourceLoaded(buildingSource)||!map.isSourceLoaded(waterSource)){if(previous)previous.dirty=true;return null;}
 const view=forSpawn?viewSignature(map):'';
 if(!previous){
  previous={data:null,index:null,dirty:true,stamp:-Infinity,view,buildings:bSource,water:wSource,buildingSource,waterSource};obstacleCache.set(map,previous);
  map.on('sourcedataloading',e=>{const c=obstacleCache.get(map);if(c&&(e.sourceId===c.buildingSource||e.sourceId===c.waterSource))c.dirty=true;});
  map.on('sourcedata',e=>{const c=obstacleCache.get(map);if(c&&(e.sourceId===c.buildingSource||e.sourceId===c.waterSource)&&e.sourceDataType!=='visibility')c.dirty=true;});
  map.on('error',()=>{const c=obstacleCache.get(map);if(c)c.dirty=true;});
  map.on('resize',()=>{const c=obstacleCache.get(map);if(c)c.dirty=true;});
  map.on('styledata',()=>{const c=obstacleCache.get(map);if(c&&(map.getSource(c.buildingSource)!==c.buildings||map.getSource(c.waterSource)!==c.water))c.dirty=true;});
  map.on('remove',()=>obstacleCache.delete(map));
 }
 if(!previous.dirty&&previous.data&&previous.buildings===bSource&&previous.water===wSource&&previous.buildingSource===buildingSource&&previous.waterSource===waterSource&&(!forSpawn||previous.view===view)&&now>=previous.stamp&&now-previous.stamp<MAX_AGE_MS)return previous;
 const data:GroundObstacle[]=[];
 try{
  for(const [source,sourceLayer,kind] of [[buildingSource,'building','building'],[waterSource,'water','water']] as const){
   for(const f of map.querySourceFeatures(source,{sourceLayer}))if(f.geometry.type==='Polygon'||f.geometry.type==='MultiPolygon')data.push({geometry:f.geometry,kind});
  }
 }catch{previous.dirty=true;return null;}
 Object.assign(previous,{data,index:null,stamp:now,dirty:false,view,buildings:bSource,water:wSource,buildingSource,waterSource});
 return previous;
}
export function loadedGroundObstacles(map:GLMap,now=Date.now()):GroundObstacleIndex|null{
 const snapshot=groundSnapshot(map,now,true);if(!snapshot?.data)return null;
 return snapshot.index??=new GroundObstacleIndex(snapshot.data);
}
export function mapGroundStep(map:GLMap,from:GroundPoint,to:GroundPoint):GroundResult{
 // A 100ms source snapshot serves a few animation frames; constructing
 // an entire spatial index for one ray would cost more than the old scan.
 const snapshot=groundSnapshot(map,Date.now(),false);
 return groundStep(from,to,snapshot?.index??snapshot?.data??[],snapshot!==null);
}
