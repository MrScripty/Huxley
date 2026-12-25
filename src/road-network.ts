import type {Map as GLMap} from 'maplibre-gl';
export type RoadPoint={lng:number;lat:number};
export type RoadLine={coordinates:readonly (readonly number[])[];grade?:string};
type Node={key:string;point:RoadPoint;edges:Edge[]};
type Edge={a:Node;b:Node;length:number};
export type RoadState={point:RoadPoint;edge:readonly [string,string];fraction:number};
type Graph={nodes:Map<string,Node>;edges:Edge[]};
const RAD=Math.PI/180, M=111195;
function vector(a:RoadPoint,b:RoadPoint):[number,number]{return [(b.lng-a.lng)*M*Math.cos((a.lat+b.lat)/2*RAD),(b.lat-a.lat)*M]}
const distance=(a:RoadPoint,b:RoadPoint)=>Math.hypot(...vector(a,b));
const key=(point:RoadPoint,grade:string)=>point.lng.toFixed(6)+','+point.lat.toFixed(6)+':'+grade;
function pointOn(e:Edge,t:number):RoadPoint{return {lng:e.a.point.lng+(e.b.point.lng-e.a.point.lng)*t,lat:e.a.point.lat+(e.b.point.lat-e.a.point.lat)*t};}
function score(a:RoadPoint,b:RoadPoint,bearing:number):number{const [x,y]=vector(a,b),d=Math.hypot(x,y);return d>0?(x*Math.sin(bearing*RAD)+y*Math.cos(bearing*RAD))/d:-1;}
export function buildRoadGraph(lines:readonly RoadLine[]):Graph{
 const nodes=new Map<string,Node>(),edges:Edge[]=[],seen=new Set<string>();
 function getNode(raw:readonly number[],grade:string){
  const point={lng:raw[0],lat:raw[1]};if(!Number.isFinite(point.lng)||!Number.isFinite(point.lat)||Math.abs(point.lng)>180||Math.abs(point.lat)>85)return null;
  const k=key(point,grade);let n=nodes.get(k);if(!n){n={key:k,point,edges:[]};nodes.set(k,n);}return n;
 }
 for(const line of lines)for(let i=1;i<line.coordinates.length;i++){
  const a=getNode(line.coordinates[i-1],line.grade??'surface'),b=getNode(line.coordinates[i],line.grade??'surface');if(!a||!b||a===b)continue;
  const k=[a.key,b.key].sort().join('|');if(seen.has(k))continue;
  const length=distance(a.point,b.point);if(length<.02)continue;const e={a,b,length};a.edges.push(e);b.edges.push(e);edges.push(e);seen.add(k);
 }
 return {nodes,edges};
}
export function anchorRoad(graph:Graph,p:RoadPoint,limitM:number):RoadState|null{
 let best:RoadState|null=null,closest=limitM;
 for(const e of graph.edges){
  const [x,y]=vector(e.a.point,p),[dx,dy]=vector(e.a.point,e.b.point),t=Math.max(0,Math.min(1,(x*dx+y*dy)/(dx*dx+dy*dy)));
  const point=pointOn(e,t),d=distance(p,point);if(d<=closest){closest=d;best={point,edge:[e.a.key,e.b.key],fraction:t};}
 }
 return best;
}
function resolve(graph:Graph,state:RoadState):{edge:Edge;t:number}|null{
 const a=graph.nodes.get(state.edge[0]),b=graph.nodes.get(state.edge[1]);if(!a||!b)return null;
 const e=a.edges.find(x=>x.a===b||x.b===b);if(!e)return null;
 return {edge:e,t:e.a===a?state.fraction:1-state.fraction};
}
/** Move a bounded metric distance through shared polyline vertices only. No geometric crossing implies a junction. */
export function advanceRoad(graph:Graph,state:RoadState,bearing:number,meters:number):RoadState|null{
 if(!Number.isFinite(bearing)||!Number.isFinite(meters)||meters<0||meters>100)return null;
 const start=resolve(graph,state);if(!start)return null;
 let {edge:e,t}=start,left=meters,p=pointOn(e,t);
 for(let i=0;i<128;i++){
  if(left<=1e-6)return {point:p,edge:[e.a.key,e.b.key],fraction:t};
  const node=t<1e-6?e.a:t>1-1e-6?e.b:null;
  if(node){
   const candidates=node.edges.map(edge=>({edge,other:edge.a===node?edge.b:edge.a})).map(c=>({...c,score:score(node.point,c.other.point,bearing)})).sort((a,b)=>b.score-a.score);
   if(!candidates.length||candidates[0].score<.15)return null;
   e=candidates[0].edge;t=e.a===node?0:1;
  }
  const d=t<1e-6?1:t>1-1e-6?-1:score(p,e.b.point,bearing)>=score(p,e.a.point,bearing)?1:-1;
  const possible=(d===1?1-t:t)*e.length;
  if(possible>=left){t+=d*left/e.length;p=pointOn(e,t);return {point:p,edge:[e.a.key,e.b.key],fraction:t};}
  t=d===1?1:0;p=pointOn(e,t);left-=possible;
 }
 return null;
}
const roadClasses=new Set(['motorway','trunk','primary','secondary','tertiary','minor','service','track']);
type GraphCache={graph:Graph|null;stamp:number;dirty:boolean;zoom:number;source:unknown;center:RoadPoint};
const graphCache=new WeakMap<GLMap,GraphCache>();
const REFRESH_MS=1500, MOVEMENT_LIMIT_M=80;
/** Cache loaded road graph between nearby frames. Source tile arrivals/removals invalidate; a bounded
 * refresh interval and geographic move limit also cover providers which omit individual events. */
export function loadedRoadGraph(map:GLMap,now=Date.now()):Graph|null{
 const source=map.getSource('openmaptiles');
 if(!source||!map.isSourceLoaded('openmaptiles')){
  const previous=graphCache.get(map);if(previous)previous.dirty=true;
  return null;
 }
 const center=map.getCenter(),zoom=map.getZoom();
 let cache=graphCache.get(map);
 if(!cache){
  cache={graph:null,stamp:-Infinity,dirty:true,zoom,source,center:{lng:center.lng,lat:center.lat}};
  graphCache.set(map,cache);
  const invalidate=()=>{const c=graphCache.get(map);if(c)c.dirty=true;};
  map.on('sourcedata',e=>{if(e.sourceId==='openmaptiles'&&e.sourceDataType!=='visibility')invalidate();});
  map.on('error',invalidate);map.on('remove',()=>graphCache.delete(map));
 }
 if(!cache.dirty&&cache.source===source&&Math.floor(zoom)===Math.floor(cache.zoom)&&distance(center,cache.center)<=MOVEMENT_LIMIT_M&&now-cache.stamp>=0&&now-cache.stamp<REFRESH_MS)return cache.graph;
 const lines:RoadLine[]=[];
 try {
  for(const f of map.querySourceFeatures('openmaptiles',{sourceLayer:'transportation'})){
   const props=f.properties??{};if(!roadClasses.has(String(props.class))||props.access==='private'||props.access==='no')continue;
   const grade=String(props.brunnel??'surface');
   if(f.geometry.type==='LineString')lines.push({coordinates:f.geometry.coordinates,grade});
   else if(f.geometry.type==='MultiLineString')for(const coordinates of f.geometry.coordinates)lines.push({coordinates,grade});
  }
 }catch{cache.dirty=true;return null;}
 cache.graph=buildRoadGraph(lines);cache.dirty=false;cache.source=source;cache.stamp=now;cache.zoom=zoom;cache.center={lng:center.lng,lat:center.lat};
 return cache.graph;
}
