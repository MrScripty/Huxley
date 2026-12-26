import type {CanvasSource,Map as GLMap} from 'maplibre-gl';
import type {Geometry,Position} from 'geojson';
import {BUILDING_FULL_HEIGHT_ZOOM,BUILDING_LAYER_ID,BUILDING_ROOF_LAYER_ID,eligibleBuilding} from './buildings.ts';

export const GROUND_SHADOW_ID='huxley-building-ground-shadow';
export const groundShadowNotice='At close zoom in daylight, approximate local building shadows follow loaded default footprint volumes on a flat-ground projection. No surveyed height, terrain/roof ray tracing, tree shadows, or measured solar exposure. Not used in sunlight or hazard calculations.';
const DEG=Math.PI/180,R=6378137,STEP=100,RADIUS=450,LENGTH=120,MAX_POLYGONS=1600,MAX_VERTICES=30000;
type Solar={elevation:number;azimuth:number};
type XY=[number,number];
type GroundFrame={center:XY;radius:number;scale:number;key:string;coordinates:[XY,XY,XY,XY]};
type PositionLike={lng:number;lat:number};
type Building={geometry:Geometry;properties?:Record<string,unknown>|null};
type Shape={rings:XY[][];offsetBase:XY;offsetTop:XY;distance:number;vertices:number};
const mercator=([lng,lat]:Position):XY=>[R*lng*DEG,R*Math.asinh(Math.tan(lat*DEG))];
const inverse=([x,y]:XY):XY=>[x/R/DEG,Math.atan(Math.sinh(y/R))/DEG];
/** Local metric projection snapped to a stable 100 m Mercator grid. */
export function groundFrame(point:PositionLike):GroundFrame|null {
 if(!Number.isFinite(point.lng)||!Number.isFinite(point.lat)||Math.abs(point.lat)>80||Math.abs(point.lng)>179)return null;
 const [x,y]=mercator([point.lng,point.lat]),center:XY=[Math.round(x/STEP)*STEP,Math.round(y/STEP)*STEP];
 const scale=1/Math.cos(inverse(center)[1]*DEG),radius=RADIUS*scale;
 const [cx,cy]=center;
 return {center,radius,scale,key:center.join(':'),coordinates:[inverse([cx-radius,cy+radius]),inverse([cx+radius,cy+radius]),inverse([cx+radius,cy-radius]),inverse([cx-radius,cy-radius])]};
}
/** Height/tan(elevation); map XY uses east/north (not canvas-down). Long
 * projected shadows are omitted rather than falsely shortened. */
export function groundOffset(height:number,sun:Solar):XY|null{
 if(!Number.isFinite(height)||height<0||!Number.isFinite(sun.elevation)||sun.elevation<12||sun.elevation>90||!Number.isFinite(sun.azimuth))return null;
 const length=height/Math.tan(sun.elevation*DEG);
 if(length>LENGTH)return null;
 return [-Math.sin(sun.azimuth*DEG)*length,-Math.cos(sun.azimuth*DEG)*length];
}
/** Split provider grouped MultiPolygons, preserve holes and union overlaps
 * at draw time. Skip malformed and unsupported heights, no new geometry claims. */
export function collectGroundShadows(buildings:readonly Building[],frame:GroundFrame,sun:Solar):Shape[]{
 const shapes:Shape[]=[];const [cx,cy]=frame.center;const m=frame.radius+LENGTH*frame.scale;
 for(const building of buildings){
  const props=building.properties;if(!eligibleBuilding(props))continue;
  const base=groundOffset(typeof props!.render_min_height==='number'?props!.render_min_height:0,sun),top=groundOffset(props!.render_height as number,sun);
  if(!base||!top||Math.hypot(top[0]-base[0],top[1]-base[1])<.1)continue;
  const geometry=building.geometry;
  const polygons=geometry.type==='Polygon'?[geometry.coordinates]:geometry.type==='MultiPolygon'?geometry.coordinates:[];
  for(const polygon of polygons){
   if(!polygon.length||polygon.some(ring=>ring.length<4||ring.some(p=>p.length<2||!Number.isFinite(p[0])||!Number.isFinite(p[1])||Math.abs(p[1])>85||Math.abs(p[0])>180)))continue;
   // Cull by source bounds before processing holes or projecting every vertex.
   let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
   const outer=polygon[0];for(const point of outer){const [x,y]=mercator(point);minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);}
   if(maxX<cx-m||minX>cx+m||maxY<cy-m||minY>cy+m)continue;
   const vertices=polygon.reduce((n,ring)=>n+ring.length,0);if(vertices>MAX_VERTICES)continue;
   const rings=polygon.map(ring=>ring.map(p=>{const [x,y]=mercator(p);return [x-cx,y-cy] as XY;}));
   const nearestX=Math.max(minX,Math.min(maxX,cx)),nearestY=Math.max(minY,Math.min(maxY,cy));
   shapes.push({rings,offsetBase:[base[0]*frame.scale,base[1]*frame.scale],offsetTop:[top[0]*frame.scale,top[1]*frame.scale],distance:Math.hypot(nearestX-cx,nearestY-cy),vertices});
  }
 }
 // Close-first bounded workload and stable ordering. Duplicate tile features
 // cannot darken overlap, because each is drawn opaque into a single mask.
 shapes.sort((a,b)=>a.distance-b.distance||a.rings[0][0][0]-b.rings[0][0][0]||a.rings[0][0][1]-b.rings[0][0][1]);
 let used=0;return shapes.slice(0,MAX_POLYGONS).filter(s=>{if(used+s.vertices>MAX_VERTICES)return false;used+=s.vertices;return true;});
}
export function paintGroundShadows(ctx:CanvasRenderingContext2D,size:number,frame:GroundFrame,shapes:readonly Shape[]){
 ctx.clearRect(0,0,size,size);ctx.fillStyle='#19202a';
 const px=size/(2*frame.radius);
 const path=(points:readonly XY[],offset:XY):void=>{
  points.forEach(([x,y],i)=>{const a=size/2+(x+offset[0])*px,b=size/2-(y+offset[1])*px;if(i)ctx.lineTo(a,b);else ctx.moveTo(a,b);});ctx.closePath();
 };
 // Project opaque top and swept wall faces. Even-odd top retains holes;
 // courtyard wall shadows may cover a portion of a courtyard as expected.
 for(const shape of shapes){
  ctx.beginPath();for(const ring of shape.rings)path(ring,shape.offsetTop);ctx.fill('evenodd');
  for(const ring of shape.rings)for(let i=1;i<ring.length;i++){
   const a=ring[i-1],b=ring[i],u=shape.offsetBase,v=shape.offsetTop;
   ctx.beginPath();path([[a[0]+u[0],a[1]+u[1]],[b[0]+u[0],b[1]+u[1]],[b[0]+v[0],b[1]+v[1]],[a[0]+v[0],a[1]+v[1]]],[0,0]);ctx.fill();
  }
 }
 // Feather only the bounded local extent so the coverage limit never looks
 // like a geographic cliff. The mask is unioned before this edge treatment.
 ctx.globalCompositeOperation='destination-in';
 const fade=ctx.createRadialGradient(size/2,size/2,size*.42,size/2,size/2,size*.50);
 fade.addColorStop(0,'#fff');fade.addColorStop(1,'#ffffff00');ctx.fillStyle=fade;ctx.fillRect(0,0,size,size);
 ctx.globalCompositeOperation='source-over';
}

/** Drape one bounded static mask above ground imagery and roads but below
 * building volumes. No per-frame geometry rebuilds or additional data request. */
export function installBuildingGroundShadows(map:GLMap){
 let sun:Solar={elevation:0,azimuth:0},terrainEnabled=false,canvas:HTMLCanvasElement|undefined;
 let requested=true;
 // Local control belongs with the solar visualization; not part of analysis.
 if(typeof document!=='undefined'){const note=document.getElementById('sun-note');if(note){const label=document.createElement('label'),box=document.createElement('input');box.type='checkbox';box.id='building-ground-shadows';box.checked=true;label.className='toggle';label.append(box,document.createTextNode(' Approximate local building shadows'));note.after(label);box.addEventListener('change',()=>{requested=box.checked;if(requested){if(eligible())schedule();}else if(active)hide('disabled');});}}
 let prior='',timer:ReturnType<typeof setTimeout>|undefined,sourceRevision=0,active=false,lost=false,removed=false,generation=0,upload=0;
 const status=map.getCanvas().dataset;
 const visible=()=>Boolean(map.getLayer(BUILDING_LAYER_ID)&&map.getLayer(BUILDING_ROOF_LAYER_ID)&&map.getLayoutProperty(BUILDING_LAYER_ID,'visibility')!=='none'&&map.getLayoutProperty(BUILDING_ROOF_LAYER_ID,'visibility')!=='none');
 function eligible(){return !lost&&!removed&&requested&&terrainEnabled&&sun.elevation>=12&&sun.elevation<=90&&map.getZoom()>=BUILDING_FULL_HEIGHT_ZOOM&&map.getTerrain()?.source==='atlas-dem'&&visible();}
 function hide(reason:string){
  if(active&&map.getLayer(GROUND_SHADOW_ID))map.setLayoutProperty(GROUND_SHADOW_ID,'visibility','none');
  const source=map.getSource<CanvasSource>(GROUND_SHADOW_ID);if(active&&source)source.pause();active=false;prior='';status.shadowState=reason;status.shadowPolygons='0';
 }
 const schedule=()=>{if(timer!==undefined||lost||removed)return;timer=setTimeout(()=>{timer=undefined;refresh();},200);};
 function refresh(){
  if(!eligible()){hide(!requested?'disabled':!visible()?'default-buildings-hidden':'outside-default-daylight-view');return;}
  const building=map.getLayer(BUILDING_LAYER_ID);
  if(!building||!('source' in building)||typeof building.source!=='string'||!map.getSource(building.source)){hide('awaiting-source');return;}
  const frame=groundFrame(map.getCenter());if(!frame){hide('outside-valid-projection');return;}
  const size=map.getCanvas().clientWidth>=640?1024:512;
  const key=[frame.key,size,sun.elevation,sun.azimuth,sourceRevision].join('|');if(key===prior)return;
  const started=performance.now();
  let shapes:Shape[];try{shapes=collectGroundShadows(map.querySourceFeatures(building.source,{sourceLayer:'building'}),frame,sun);}catch{hide('source-unavailable');return;}
  if(!shapes.length){hide('no-supported-volume');prior=key;return;}
  canvas??=document.createElement('canvas');canvas.width=canvas.height=size;const ctx=canvas.getContext('2d');if(!ctx){hide('canvas-unavailable');return;}
  paintGroundShadows(ctx,size,frame,shapes);
  if(!map.getSource(GROUND_SHADOW_ID))map.addSource(GROUND_SHADOW_ID,{type:'canvas',canvas,animate:false,coordinates:frame.coordinates});
  const source=map.getSource<CanvasSource>(GROUND_SHADOW_ID)!;
  if(!map.getLayer(GROUND_SHADOW_ID))map.addLayer({id:GROUND_SHADOW_ID,type:'raster',source:GROUND_SHADOW_ID,paint:{'raster-opacity':.43,'raster-fade-duration':0}},BUILDING_LAYER_ID);
  // Update one frame, then stop CanvasSource's animation, never maintaining
  // a continuous rendering loop just for shadows. Latest generation wins.
  source.setCoordinates(frame.coordinates);source.play();const token=++upload;
  map.once('render',()=>{if(token===upload&&map.getSource(GROUND_SHADOW_ID)===source)source.pause();});
  if(!active)map.setLayoutProperty(GROUND_SHADOW_ID,'visibility','visible');
  active=true;prior=key;status.shadowState='active';status.shadowPolygons=String(shapes.length);status.shadowGeneration=String(++generation);status.shadowMilliseconds=(performance.now()-started).toFixed(2);
 }
 function viewChanged(){
  if(!eligible()){if(active)hide('outside-default-daylight-view');return;}
  const frame=groundFrame(map.getCenter());if(frame&&(!prior||!prior.startsWith(frame.key+'|')))schedule();
 }
 let shown=false;
 function styleChanged(){const next=visible();if(next===shown)return;shown=next;if(!shown){hide('default-buildings-hidden');return;}if(eligible())schedule();}
 map.on('styledata',styleChanged);
 map.on('move',viewChanged);map.on('moveend',viewChanged);
 map.on('resize',()=>{if(eligible())schedule();});
 map.on('sourcedata',e=>{const building=map.getLayer(BUILDING_LAYER_ID);if(eligible()&&e.isSourceLoaded&&building&&'source' in building&&building.source===e.sourceId){sourceRevision++;schedule();}});
 map.on('terrain',()=>{if(!eligible()){if(active)hide('outside-default-daylight-view');}else schedule();});
 map.on('webglcontextlost',()=>{lost=true;active=false;prior='';status.shadowState='graphics-context-lost';status.shadowPolygons='0';if(timer!==undefined)clearTimeout(timer);timer=undefined;});
 map.on('webglcontextrestored',()=>{lost=false;map.once('idle',()=>{if(map.getLayer(GROUND_SHADOW_ID))map.removeLayer(GROUND_SHADOW_ID);if(map.getSource(GROUND_SHADOW_ID))map.removeSource(GROUND_SHADOW_ID);if(eligible())schedule();});});
 map.on('remove',()=>{removed=true;if(timer!==undefined)clearTimeout(timer);timer=undefined;});
 return (next:Solar,enabled:boolean)=>{sun=next;terrainEnabled=enabled;if(eligible())schedule();else if(active)hide('outside-default-daylight-view');};
}
