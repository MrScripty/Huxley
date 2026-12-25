import type {Map as GLMap, GeoJSONSource, StyleSpecification} from 'maplibre-gl';
import type {Feature, FeatureCollection, Geometry, MultiPolygon, Polygon, Position} from 'geojson';

export const VEGETATION_ID = 'huxley-vegetation';
const RADIUS=6378137, DEG=Math.PI/180, GRID=32, LIMIT=1000;
type XY=[number, number];
type AreaGeometry=Polygon|MultiPolygon;
export type WorldArea={geometry:Geometry; properties?:Record<string,unknown>|null};
type Bounds={west:number;south:number;east:number;north:number};
type TreeProperties={representation:'procedural canopy';height:number;base:number;class:string;};
export type TreeCollection=FeatureCollection<Polygon,TreeProperties>;
export const treeNotice='Illustrative canopy in mapped OSM woodland/mangrove polygons. Tree positions, heights and species are not observed.';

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
function contains(geometry:Geometry,p:XY):boolean{return polygons(geometry).some(poly=>poly.length>0&&ringContains(p,poly[0])&&!poly.slice(1).some(r=>ringContains(p,r)));}
// Tile boundaries and duplicated source features cannot create duplicated canopy.
function hash(x:number,y:number):number { let n=(Math.imul(x,0x9e3779b1)^Math.imul(y,0x85ebca6b))|0;n=Math.imul(n^(n>>>16),0x7feb352d);return ((n^(n>>>15))>>>0)/4294967296;}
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
export function buildCanopy(bounds:Bounds,cover:readonly WorldArea[],obstructions:readonly WorldArea[],zoom:number):TreeCollection{
 const features:TreeCollection['features']=[];
 const output:TreeCollection={type:'FeatureCollection',features};
 if(zoom<15||!Number.isFinite(zoom)||![bounds.west,bounds.east,bounds.south,bounds.north].every(Number.isFinite)||bounds.west>=bounds.east||bounds.south>=bounds.north||bounds.south<=-85||bounds.north>=85)return output;
 const woods=cover.flatMap(f=>{const kind=forestClass(f.properties);return kind&&polygons(f.geometry).length?[{geometry:f.geometry as AreaGeometry,kind}]:[]});
 if(!woods.length)return output;
 const a=project([bounds.west,bounds.south]),b=project([bounds.east,bounds.north]);
 const x0=Math.floor(a[0]/GRID),x1=Math.floor(b[0]/GRID),y0=Math.floor(a[1]/GRID),y1=Math.floor(b[1]/GRID);
 if((x1-x0+1)*(y1-y0+1)>12000)return output; // avoid near-horizon or unusually large viewports
 for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++){
  const h=hash(x,y), center:XY=[(x+.2+.6*h)*GRID,(y+.2+.6*hash(y,x))*GRID], p=unproject(center);
  if(p[0]<bounds.west||p[0]>bounds.east||p[1]<bounds.south||p[1]>bounds.north)continue;
  const mapped=woods.find(f=>contains(f.geometry,p));
  if(!mapped||obstructions.some(f=>contains(f.geometry,p)))continue;
  const radius=2+2*h, height=mapped.kind==='mangrove'?3+4*h:6+7*h;
  const ring:Position[]=[];
  for(let i=0;i<8;i++){const theta=i*Math.PI/4;ring.push(unproject([center[0]+radius*Math.cos(theta),center[1]+radius*Math.sin(theta)]));}
  ring.push(ring[0]);
  features.push({type:'Feature',id: x+':'+y,geometry:{type:'Polygon',coordinates:[ring]},properties:{representation:'procedural canopy',height,base:height*.55,class:mapped.kind}});
 }
 // Deterministic downsampling, rather than a one-sided rectangle cut off at camera limits.
 if(features.length>LIMIT)features.splice(0,features.length,...features.sort((a,b)=>String(a.id).localeCompare(String(b.id))).filter((_,i)=>i%Math.ceil(features.length/LIMIT)===0));
 return output;
}
const layers=(style:StyleSpecification,name:string)=>style.layers.filter(l=>'source-layer' in l&&l['source-layer']===name).map(l=>l.id);
/** Explicitly enabled by UI. Streams from already loaded visible vector tiles only. No additional API requests. */
export function installVegetation(map:GLMap,enabled:()=>boolean):()=>void {
 const empty:TreeCollection={type:'FeatureCollection',features:[]};
 map.addSource(VEGETATION_ID,{type:'geojson',data:empty,attribution:'<a href="https://www.openstreetmap.org/copyright">OSM contributors</a>; illustrative canopy'});
 map.addLayer({id:VEGETATION_ID,type:'fill-extrusion',source:VEGETATION_ID,minzoom:15,paint:{
  'fill-extrusion-color':['match',['get','class'],'mangrove','#34674e','#39714a'],
  'fill-extrusion-height':['get','height'],'fill-extrusion-base':['get','base'],'fill-extrusion-opacity':.94
 }},map.getStyle().layers?.find(l=>l.type==='symbol')?.id);
 function refresh(){
   const source=map.getSource(VEGETATION_ID) as GeoJSONSource|undefined;if(!source)return;
   if(!enabled()||map.getZoom()<15){source.setData(empty);return;}
   const style=map.getStyle(), cover=layers(style,'landcover');
   if(!cover.length){source.setData(empty);return;}
   const excluded=[...layers(style,'building'),...layers(style,'water')];
   const land=map.queryRenderedFeatures({layers:cover});
   const blocked=excluded.length?map.queryRenderedFeatures({layers:excluded}):[];
   const b=map.getBounds();
   source.setData(buildCanopy({west:b.getWest(),south:b.getSouth(),east:b.getEast(),north:b.getNorth()},land,blocked,map.getZoom()));
 }
 let timer:ReturnType<typeof setTimeout>|undefined;
 const schedule=()=>{if(timer!==undefined)clearTimeout(timer);timer=setTimeout(()=>{timer=undefined;refresh();},160);};
 map.on('moveend',schedule);
 // source tile completion may follow moveend; update once for visible provider data, not for our own output
 map.on('sourcedata',e=>{if(e.sourceId!==VEGETATION_ID&&e.isSourceLoaded)schedule();});
 map.on('remove',()=>{if(timer!==undefined)clearTimeout(timer);});
 schedule();
 return schedule;
}
