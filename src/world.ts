import type {Map as GLMap, StyleSpecification} from 'maplibre-gl';
import type {Feature, FeatureCollection, Geometry, MultiPolygon, Polygon, Position} from 'geojson';
import maplibregl from 'maplibre-gl';
import {VegetationMeshLayer} from './tree-renderer.ts';
import type {TreeInstance} from './tree-mesh.ts';
import {createHistoricalForest,forestSourceNotice,type HistoricalForestSampler} from './vegetation-mask.ts';
import {createNativeForest,nativeForestSupport,type NativeClass} from './native-forest.ts';
import {modeledCanopyHeight,intersectsCanopyGuide,type CanopyHeightGuide} from './canopy-height-guide.ts';
import {modeledCrownProxy,type CanopyPlacementGuide} from './canopy-placement-guide.ts';
import {crownClearance} from './canopy-obstacles.ts';

export const VEGETATION_ID = 'huxley-vegetation';
const RADIUS=6378137, DEG=Math.PI/180, GRID=9, LIMIT=1000;
type XY=[number, number];
type AreaGeometry=Polygon|MultiPolygon;
export type CanopyStats={polygonTests:number;gridCandidates:number};
type IndexedPolygon={rings:Position[][];kind:string;minX:number;maxX:number;minY:number;maxY:number};
export type WorldArea={geometry:Geometry; properties?:Record<string,unknown>|null};
type Bounds={west:number;south:number;east:number;north:number};
type TreeProperties={representation:'procedural canopy';height:number;base:number;class:string;support:'osm'|'worldcover-2021';heightSource:'procedural'|'historical-canopy-model';placementSource?:'historical-crown-proxy';};
export type TreeCollection=FeatureCollection<Polygon,TreeProperties>;
export const treeNotice='Illustrative 3D trunks and irregular broadleaf/mangrove crowns based on mapped OSM woodland/mangrove polygons or historical ESA WorldCover 2021 native / coarse forest cells. Zoom in (14+) to see them; tree positions, dimensions and species are not observed. '+forestSourceNotice;

function project(p:Position):XY { return [RADIUS*p[0]*DEG,RADIUS*Math.log(Math.tan(Math.PI/4+p[1]*DEG/2))]; }
function unproject(p:XY):XY { return [p[0]/RADIUS/DEG,(2*Math.atan(Math.exp(p[1]/RADIUS))-Math.PI/2)/DEG]; }
function polygons(g:Geometry):Position[][][] {return g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[];}
function ringContains(p:XY, ring:Position[]):boolean {
 let inside=false;
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
   const [x1,y1]=ring[i], [x2,y2]=ring[j];
   if((y1>p[1])!==(y2>p[1])&&p[0]<(x2-x1)*(p[1]-y1)/(y2-y1)+x1)inside=!inside;
 }
 return inside;
}
function indexPolygons(areas:readonly {geometry:Geometry;kind:string}[]):IndexedPolygon[]{
 return areas.flatMap(f=>polygons(f.geometry).flatMap(rings=>{
  if(!rings[0]?.length)return [];
  let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
  for(const [x,y] of rings[0]){minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);}
  return [{rings,kind:f.kind,minX,maxX,minY,maxY}];
 }));
}
function containing(index:readonly IndexedPolygon[],p:XY,stats?:CanopyStats):IndexedPolygon|undefined{
 for(const f of index){
  if(p[0]<f.minX||p[0]>f.maxX||p[1]<f.minY||p[1]>f.maxY)continue;
  if(stats)stats.polygonTests++;
  if(ringContains(p,f.rings[0])&&!f.rings.slice(1).some(r=>ringContains(p,r)))return f;
 }
 return undefined;
}
// Tile boundaries and duplicated source features cannot create duplicated canopy.
function hash(x:number,y:number):number { let n=(Math.imul(x,0x9e3779b1)^Math.imul(y,0x85ebca6b))|0;n=Math.imul(n^(n>>>16),0x7feb352d);return ((n^(n>>>15))>>>0)/4294967296;}
const rank=(id:Feature['id'])=>{const [x,y]=String(id).split(':').map(Number);return hash(y+7919,x-104729);};
export function forestClass(props?:Record<string,unknown>|null):string|null {
 if(props?.subclass==='mangrove')return 'mangrove';
 if(props?.class==='wood'||props?.subclass==='wood'||props?.subclass==='forest')return 'woodland';
 return null;
}
export function buildingHeight(props?:Record<string,unknown>|null):{height:number|null;source:string}{
 const n=props?.render_height;
 if(typeof n!=='number'||!Number.isFinite(n)||n<=0)return {height:null,source:'No usable mapped rendering height'};
 return {height:n,source:'OpenMapTiles rendering height; may be derived from levels or provider default, not independently measured'};
}
export function buildCanopy(bounds:Bounds,cover:readonly WorldArea[],obstructions:readonly WorldArea[],zoom:number,stats?:CanopyStats,historical?:HistoricalForestSampler,heightGuide?:CanopyHeightGuide,placementGuide?:CanopyPlacementGuide,transportation:readonly WorldArea[]=[]):TreeCollection{
 const features:TreeCollection['features']=[];
 const output:TreeCollection={type:'FeatureCollection',features};
 if(zoom<14||!Number.isFinite(zoom)||![bounds.west,bounds.east,bounds.south,bounds.north].every(Number.isFinite)||bounds.west>=bounds.east||bounds.south>=bounds.north||bounds.south<=-85||bounds.north>=85)return output;
 const woods=indexPolygons(cover.flatMap(f=>{const kind=forestClass(f.properties);return kind?[{geometry:f.geometry as AreaGeometry,kind}]:[]}));
 const blocked=indexPolygons(obstructions.map(f=>({geometry:f.geometry,kind:'blocked'})));
 
 let cleared:ReturnType<typeof crownClearance>|undefined;
 if(!woods.length&&!historical)return output;
 const a=project([bounds.west,bounds.south]),b=project([bounds.east,bounds.north]);
 let stride=zoom>=17?1:zoom>=15.5?2:3;
 // At a very oblique view retain the bounded footprint and coarsen rather than returning no trees.
 const span=Math.max(1,b[0]-a[0]) * Math.max(1,b[1]-a[1]);
 stride=Math.max(stride,Math.ceil(Math.sqrt(span/10000)/GRID));
 const step=GRID*stride;
 const x0=Math.floor(a[0]/step)*stride,x1=Math.floor(b[0]/step)*stride,y0=Math.floor(a[1]/step)*stride,y1=Math.floor(b[1]/step)*stride;
 if(((x1-x0)/stride+1)*((y1-y0)/stride+1)>12000)return output; // avoid near-horizon or unusually large viewports
 for(let x=x0;x<=x1;x+=stride)for(let y=y0;y<=y1;y+=stride){
  if(stats)stats.gridCandidates++;
  const h=hash(x,y);let center:XY=[(x+.2+.6*h)*GRID,(y+.2+.6*hash(y,x))*GRID];let p=unproject(center);
  if(p[0]<bounds.west||p[0]>bounds.east||p[1]<bounds.south||p[1]>bounds.north)continue;
  const mapped=containing(woods,p,stats);
  const kind=mapped?.kind??historical?.(p);if(!kind||containing(blocked,p,stats))continue;
  let radius=2+2*h,estimate=heightGuide?.(p),refined=false;
  const supportedHeight=typeof estimate==='number'&&Number.isFinite(estimate)&&estimate>=3&&estimate<=50;
  // Keep original forest support and existing candidate identity. Only refine within a qualified
  // historical height block; failed/unknown alignment or an obstacle leaves the old tree unchanged.
  if(supportedHeight&&placementGuide){const proxy=placementGuide(x,y);if(proxy){
   const next:XY=[proxy.center[0],proxy.center[1]],nextP=unproject(next),nextKind=containing(woods,nextP,stats),nextSupport=nextKind?.kind??historical?.(nextP),nextHeight=heightGuide?.(nextP);
   const within=nextP[0]>=bounds.west&&nextP[0]<=bounds.east&&nextP[1]>=bounds.south&&nextP[1]<=bounds.north;
   if(within&&nextSupport===kind&&Boolean(nextKind)===Boolean(mapped)&&typeof nextHeight==='number'&&nextHeight>=3&&nextHeight<=50&&Number.isFinite(nextHeight)&&!containing(blocked,nextP,stats)){
    cleared??=crownClearance([...obstructions,...transportation]);
    // Procedural branches can extend beyond the nominal crown proxy; inflate clearance modestly.
    if(cleared(next,proxy.radius*1.25)){center=next;p=nextP;radius=proxy.radius;estimate=nextHeight;refined=true;}
   }
  }}
  const height=typeof estimate==='number'&&Number.isFinite(estimate)&&estimate>=3&&estimate<=50?estimate:kind==='mangrove'?3+4*h:6+7*h;
  const ring:Position[]=[];
  for(let i=0;i<8;i++){const theta=i*Math.PI/4;ring.push(unproject([center[0]+radius*Math.cos(theta),center[1]+radius*Math.sin(theta)]));}
  ring.push(ring[0]);
  features.push({type:'Feature',id: x+':'+y,geometry:{type:'Polygon',coordinates:[ring]},properties:{representation:'procedural canopy',height,base:height*.55,class:kind,support:mapped?'osm':'worldcover-2021',heightSource:supportedHeight?'historical-canopy-model':'procedural',...(refined?{placementSource:'historical-crown-proxy' as const}:{})}});
 }
 // Deterministic downsampling, rather than a one-sided rectangle cut off at camera limits.
 if(features.length>LIMIT)features.splice(0,features.length,...features.sort((a,b)=>rank(a.id)-rank(b.id)||String(a.id).localeCompare(String(b.id))).slice(0,LIMIT));
 return output;
}
const layers=(style:StyleSpecification,name:string)=>style.layers.filter(l=>'source-layer' in l&&l['source-layer']===name).map(l=>l.id);
/** Bound the near-horizon sampling footprint while including the view target. */
export function localCanopyBounds(bounds:Bounds,center:{lng:number;lat:number},zoom:number):Bounds{
 const range=zoom>=17?.004:zoom>=15.5?.007:.010;
 return {west:Math.max(bounds.west,center.lng-range),east:Math.min(bounds.east,center.lng+range),south:Math.max(bounds.south,center.lat-range),north:Math.min(bounds.north,center.lat+range)};
}
export function canopyInstances(data:TreeCollection,origin:{x:number;y:number;z:number},elevation:(point:[number,number])=>number|null,maxTrees=1000):TreeInstance[]{
 const trees:TreeInstance[]=[];
 const ranked=data.features.map(f=>{const ring=f.geometry.coordinates[0].slice(0,-1),n=ring.length;const center=ring.reduce((p,q)=>[p[0]+q[0]/n,p[1]+q[1]/n],[0,0]) as [number,number];const coord=maplibregl.MercatorCoordinate.fromLngLat(center,0);return {f,ring,center,distance:Math.hypot(coord.x-origin.x,coord.y-origin.y)};}).sort((a,b)=>a.distance-b.distance).slice(0,maxTrees);
 for(const {f,ring,center} of ranked){
  const e=elevation(center);if(e===null||!Number.isFinite(e))continue;
  const coord=maplibregl.MercatorCoordinate.fromLngLat(center,e),scale=coord.meterInMercatorCoordinateUnits();
  const radius=Math.hypot(...project(center).map((v,i)=>v-project(ring[0])[i]))*Math.cos(center[1]*DEG);
  const [gx,gy]=String(f.id).split(':').map(Number);
  trees.push({x:coord.x-origin.x,y:coord.y-origin.y,z:coord.z-origin.z,radius,height:f.properties.height,scale,seed:(Math.imul(gx,39119)^Math.imul(gy,58159))|0,modeledHeight:f.properties.heightSource==='historical-canopy-model',modeledPlacement:f.properties.placementSource==='historical-crown-proxy',shape:f.properties.class==='mangrove'?'mangrove':'broadleaf'});
 }
 // Stable close-first priority, rather than clipping all near foliage when the vertex cap is reached.
 return trees.sort((a,b)=>Math.hypot(a.x,a.y)-Math.hypot(b.x,b.y));
}
/** Stream only existing visible OSM polygon data; no additional data endpoint. */
export function installVegetation(map:GLMap,enabled:()=>boolean,status:(count:number,vertices:number,osm?:number,historical?:number,state?:string,modeled?:number,maxModeledHeight?:number,refined?:number)=>void=()=>{},guideEnabled:()=>boolean=()=>true,placementEnabled:()=>boolean=()=>true,nativeEnabled:()=>boolean=()=>true,onNativeStatus:(s:{ready:number;pending:number;failed:number;groups:number;decodedBytes:number;nativeCandidates:number;coarseCandidates:number;osmConflicts:number;enabled:boolean;zoom:number;treeCap:number;vertexCap:number;detailed:boolean})=>void=()=>{}):()=>void {
 let osm=0,history=0,guideValues:number[]=[],placementValues:boolean[]=[],stage='awaiting-local-view';
 const layer=new VegetationMeshLayer(VEGETATION_ID,(count,vertices)=>{const supported=guideValues.slice(0,count).filter(h=>h>0);status(count,vertices,count?osm:0,count?history:0,stage,supported.length,supported.length?Math.max(...supported):0,placementValues.slice(0,count).filter(Boolean).length);});status(0,0,0,0,stage);
 map.addLayer(layer,map.getStyle().layers?.find(l=>l.type==='symbol')?.id);
 let prior='',terrainRevision=0,contextLost=false;
 const historical=createHistoricalForest(()=>schedule());
 const native=createNativeForest(()=>schedule());
 const nativeStatus=(nativeCandidates=0,coarseCandidates=0,osmConflicts=0,zoom=0,treeCap=0,vertexCap=0,detailed=false)=>onNativeStatus({...native.coverage(),nativeCandidates,coarseCandidates,osmConflicts,enabled:nativeEnabled(),zoom,treeCap,vertexCap,detailed});
 const clear=(reason:string)=>{stage=reason;if(prior){prior='';layer.update([], [0,0,0],false);}else status(0,0,0,0,stage);};
 function refresh(){
   if(contextLost||!enabled()||map.getZoom()<14||!map.getTerrain()||!map.getSource('atlas-dem')){historical.refresh(null);native.refresh(null);nativeStatus();clear('awaiting-local-view');return;}
   if(!map.isSourceLoaded('atlas-dem')){clear('awaiting-local-terrain');return;}
   const style=map.getStyle();if(!style||!map.getLayer(VEGETATION_ID)){clear('awaiting-style');return;}const cover=layers(style,'landcover');
   const b=map.getBounds(),center=map.getCenter(),zoom=map.getZoom();
   const local=localCanopyBounds({west:b.getWest(),south:b.getSouth(),east:b.getEast(),north:b.getNorth()},center,zoom),guideActive=guideEnabled()&&intersectsCanopyGuide(local);
   const excluded=[...layers(style,'building'),...layers(style,'water')];const roads=guideActive?layers(style,'transportation'):[];
   const land:WorldArea[]=cover.length?map.queryRenderedFeatures({layers:cover}):[];
   const blocked:WorldArea[]=excluded.length?map.queryRenderedFeatures({layers:excluded}):[];
   const transport:WorldArea[]=roads.length?map.queryRenderedFeatures({layers:roads}):[];let completeTransport=true;
   // Provider vector source features remain available through photo layers and include nearby polygons offscreen.
   if(map.getSource('openmaptiles')){try{if(!land.length)land.push(...map.querySourceFeatures('openmaptiles',{sourceLayer:'landcover'}));for(const sourceLayer of ['building','water'])blocked.push(...map.querySourceFeatures('openmaptiles',{sourceLayer}));if(guideActive)transport.push(...map.querySourceFeatures('openmaptiles',{sourceLayer:'transportation'}));}catch{completeTransport=false;/* rendered exclusions remain available for baseline only */ }}
   const small=map.getCanvas().clientWidth<640;
   const detail=zoom>=17&&!small,treeCap=small?300:detail?590:900,vertexCap=small?95000:420000;
   historical.refresh(local);native.refresh(nativeEnabled()?local:null);
   const sourceClass=(p:readonly [number,number]):NativeClass|null=>nativeEnabled()?native.query(p):null;
   const data=buildCanopy(local,land,blocked,zoom,undefined,p=>nativeForestSupport(sourceClass(p),()=>historical.query(p)),guideActive?modeledCanopyHeight:undefined,guideActive&&placementEnabled()&&completeTransport?modeledCrownProxy:undefined,transport);
   // Only rebuild for changed placement/LOD/terrain, not continuously for every camera frame.
   let nativeCandidates=0,coarseCandidates=0,osmConflicts=0;
   // Source-based candidate counts, not observed stands. Existing OSM precedence is unchanged.
   for(const f of data.features){const ring=f.geometry.coordinates[0].slice(0,-1),p=ring.reduce((sum,q)=>[sum[0]+q[0]/ring.length,sum[1]+q[1]/ring.length],[0,0]) as [number,number],kind=sourceClass(p);if(f.properties.support==='osm'){if(kind!==null&&kind!==f.properties.class)osmConflicts++;}else if(kind==='woodland'||kind==='mangrove')nativeCandidates++;else coarseCandidates++;}
   nativeStatus(nativeCandidates,coarseCandidates,osmConflicts,zoom,treeCap,vertexCap,detail);
   const coverage=historical.coverage();stage=data.features.length?'geometry-available':coverage.pending?'loading-historical-forest':coverage.failed?'historical-mask-unavailable':'no-supported-forest-in-view';
   const key=terrainRevision+'|'+detail+'|'+small+'|'+stage+'|'+data.features.map(f=>f.id+':'+f.properties.class+':'+f.properties.support+':'+f.properties.heightSource+':'+(f.properties.placementSource??'procedural')).sort().join('|');
   if(key===prior)return;prior=key;
   const c=maplibregl.MercatorCoordinate.fromLngLat(center,0);
   const trees=canopyInstances(data,c,p=>map.queryTerrainElevation(p),treeCap);
   osm=data.features.filter(f=>f.properties.support==='osm').length;history=data.features.length-osm;guideValues=trees.map(t=>t.modeledHeight?t.height:0);placementValues=trees.map(t=>!!t.modeledPlacement);
   layer.update(trees,[c.x,c.y,c.z],detail,vertexCap);
 }
 let timer:ReturnType<typeof setTimeout>|undefined;
 const schedule=()=>{if(timer!==undefined)return;timer=setTimeout(()=>{timer=undefined;refresh();},350);};
 map.on('moveend',schedule);
 map.on('sourcedata',e=>{
   if(!e.isSourceLoaded)return;
   if(e.sourceId==='atlas-dem'){terrainRevision++;schedule();return;}
   const style=map.getStyle();
   if(style?.layers.some(l=>'source-layer' in l&&['landcover','water','building','transportation'].includes(l['source-layer']??'')&&'source' in l&&l.source===e.sourceId))schedule();
 });
 map.on('terrain',()=>{terrainRevision++;schedule();});
 map.on('resize',schedule);
 map.on('idle',()=>{if(!prior&&enabled()&&map.getZoom()>=14)schedule();});
 map.on('webglcontextlost',()=>{contextLost=true;if(timer!==undefined)clearTimeout(timer);timer=undefined;prior='';status(0,0,0,0,'graphics-context-lost');});
 map.on('webglcontextrestored',()=>{map.once('idle',()=>{contextLost=false;if(!map.getLayer(VEGETATION_ID))map.addLayer(layer,map.getStyle().layers?.find(l=>l.type==='symbol')?.id);terrainRevision++;schedule();});});
 map.on('remove',()=>{contextLost=true;historical.refresh(null);native.dispose();if(timer!==undefined)clearTimeout(timer);});
 schedule();
 return schedule;
}
