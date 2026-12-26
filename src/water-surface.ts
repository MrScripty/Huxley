import type {CanvasSource,Map as GLMap} from 'maplibre-gl';
import type {Geometry,Position} from 'geojson';
import {overlayBefore,repairOverlays,WATER_SURFACE_ID} from './overlay-order.ts';

export const waterSurfaceNotice='Static illustrative daylight ripple shading within loaded mapped ocean, lake and reservoir polygons at close zoom (14.8+). Not measured wind, wave height, water level or motion; historical photos remain beneath this optional shading. No physical water-surface deformation or change to elevation, flood or marine analyses.';
const R=6378137,DEG=Math.PI/180,STEP=100,RADIUS=520,MAX_POLYGONS=512,MAX_VERTICES=40000,MIN_ZOOM=14.8,PERIOD=96,TEXTURE_SIZE=128;
type XY=[number,number];
type Solar={elevation:number;azimuth:number};
type Frame={center:XY;radius:number;scale:number;key:string;coordinates:[XY,XY,XY,XY]};
type Water={geometry:Geometry;properties?:Record<string,unknown>|null};
type Shape={rings:XY[][];vertices:number;distance:number};
const project=([lng,lat]:Position):XY=>[R*lng*DEG,R*Math.asinh(Math.tan(lat*DEG))];
const invert=([x,y]:XY):XY=>[x/R/DEG,Math.atan(Math.sinh(y/R))/DEG];
export function waterFrame(lng:number,lat:number):Frame|null{
 if(!Number.isFinite(lng)||!Number.isFinite(lat)||Math.abs(lat)>80||Math.abs(lng)>179)return null;
 const [x,y]=project([lng,lat]),center:XY=[Math.round(x/STEP)*STEP,Math.round(y/STEP)*STEP];
 const scale=1/Math.cos(invert(center)[1]*DEG),radius=RADIUS*scale,[cx,cy]=center;
 return {center,scale,radius,key:center.join(':'),coordinates:[invert([cx-radius,cy+radius]),invert([cx+radius,cy+radius]),invert([cx+radius,cy-radius]),invert([cx-radius,cy-radius])]};
}
/** Respect mapped geometry and class. No invented water mask, river width,
 * seasonal pond or pool ripples. Tile-edge duplicates never increase opacity. */
export function collectWaterShapes(data:readonly Water[],frame:Frame):Shape[]{
 const result:Shape[]=[],[cx,cy]=frame.center,r=frame.radius;
 for(const feature of data){
  const p=feature.properties;if(!p||!['ocean','lake','reservoir'].includes(String(p.class))||['true','1','yes'].includes(String(p.intermittent)))continue;
  const g=feature.geometry;if(!g)continue;
  const polygons=g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[];
  for(const polygon of polygons){
   if(!polygon.length||polygon.some(ring=>ring.length<4||ring.some(v=>v.length<2||!Number.isFinite(v[0])||!Number.isFinite(v[1])||Math.abs(v[0])>180||Math.abs(v[1])>85)))continue;
   let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
   for(const v of polygon[0]){const [x,y]=project(v);minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);}
   if(maxX<cx-r||minX>cx+r||maxY<cy-r||minY>cy+r)continue;
   const vertices=polygon.reduce((n,v)=>n+v.length,0);if(vertices>MAX_VERTICES)continue;
   const nearX=Math.max(minX,Math.min(maxX,cx)),nearY=Math.max(minY,Math.min(maxY,cy));
   result.push({rings:polygon.map(ring=>ring.map(v=>{const [x,y]=project(v);return [x-cx,y-cy] as XY;})),vertices,distance:Math.hypot(cx-nearX,cy-nearY)});
  }
 }
 result.sort((a,b)=>a.distance-b.distance||a.rings[0][0][0]-b.rings[0][0][0]||a.rings[0][0][1]-b.rings[0][0][1]);
 let used=0;return result.slice(0,MAX_POLYGONS).filter(v=>{if(used+v.vertices>MAX_VERTICES)return false;used+=v.vertices;return true;});
}
/** Static, locally repeatable visual slopes; no wind/wave observations or
 * physical hydrodynamics inferred. Unit normals use projected east and north. */
export function rippleNormal(east:number,north:number):[number,number,number]{
 const k=2*Math.PI/PERIOD,q=k*(5*east+2*north),r=k*(-2*east+6*north),s=k*(east-3*north),t=k*(4*east-6*north);
 const ex=.17*Math.cos(q)-.08*Math.cos(r)+.08*Math.cos(s)+.055*Math.cos(t),ny=.067*Math.cos(q)+.27*Math.cos(r)-.2*Math.cos(s)-.078*Math.cos(t);
 const len=Math.hypot(ex,ny,1);return [-ex/len,-ny/len,1/len];
}
export function rippleShade(east:number,north:number,sun:Solar):{light:boolean;alpha:number}{
 if(!Number.isFinite(sun.elevation)||!Number.isFinite(sun.azimuth)||sun.elevation<=5)return {light:true,alpha:0};
 const el=Math.min(90,sun.elevation)*DEG,a=sun.azimuth*DEG,n=rippleNormal(east,north);
 const incident=Math.sin(a)*Math.cos(el)*n[0]+Math.cos(a)*Math.cos(el)*n[1]+Math.sin(el)*n[2];
 // This is a visual contrast about a flat-normal reference, not radiance.
 const delta=incident-Math.sin(el),strength=Math.min(1,(sun.elevation-5)/15);
 return {light:delta>0,alpha:Math.min(.52,Math.abs(delta)*1.55)*strength};
}
export function paintWaterMask(ctx:CanvasRenderingContext2D,size:number,frame:Frame,shapes:readonly Shape[]):void{
 ctx.clearRect(0,0,size,size);ctx.fillStyle='#fff';const px=size/(2*frame.radius);
 for(const shape of shapes){
  ctx.beginPath();for(const ring of shape.rings){ring.forEach(([x,y],i)=>{const a=size/2+x*px,b=size/2-y*px;if(i)ctx.lineTo(a,b);else ctx.moveTo(a,b);});ctx.closePath();}ctx.fill('evenodd');
 }
}
/** Solar-dependent, integer spatial frequency texture cached until sun changes. */
export function rippleTexture(ctx:CanvasRenderingContext2D,sun:Solar):void{
 const rgba=ctx.createImageData(TEXTURE_SIZE,TEXTURE_SIZE);
 for(let y=0;y<TEXTURE_SIZE;y++)for(let x=0;x<TEXTURE_SIZE;x++){
  const i=4*(y*TEXTURE_SIZE+x),v=rippleShade(x*PERIOD/TEXTURE_SIZE,-y*PERIOD/TEXTURE_SIZE,sun);
  rgba.data[i]=v.light?196:11;rgba.data[i+1]=v.light?234:44;rgba.data[i+2]=v.light?242:72;rgba.data[i+3]=Math.round(255*v.alpha);
 }
 ctx.putImageData(rgba,0,0);
}
export function waterPatternTransform(frame:Frame,size:number){
 const px=size/(2*frame.radius),left=frame.center[0]-frame.radius,top=frame.center[1]+frame.radius,mod=(x:number)=>((x%PERIOD)+PERIOD)%PERIOD;
 return {scale:PERIOD*px/TEXTURE_SIZE,x:-mod(left)*px,y:-mod(-top)*px};
}
/** Transparent tint only, cached texture repeated at stable world phase. */
export function paintWaterRipples(ctx:CanvasRenderingContext2D,mask:HTMLCanvasElement,texture:HTMLCanvasElement,size:number,frame:Frame):void{
 const pattern=ctx.createPattern(texture,'repeat');ctx.clearRect(0,0,size,size);if(!pattern)return;
 const tr=waterPatternTransform(frame,size);pattern.setTransform(new DOMMatrix([tr.scale,0,0,tr.scale,tr.x,tr.y]));
 ctx.fillStyle=pattern;ctx.fillRect(0,0,size,size);
 ctx.globalCompositeOperation='destination-in';ctx.drawImage(mask,0,0);
 const fade=ctx.createRadialGradient(size/2,size/2,size*.40,size/2,size/2,size*.50);
 fade.addColorStop(0,'#fff');fade.addColorStop(1,'#ffffff00');ctx.fillStyle=fade;ctx.fillRect(0,0,size,size);
 ctx.globalCompositeOperation='source-over';
}
export function installWaterSurface(map:GLMap){
 let sun:Solar={elevation:0,azimuth:0},terrainEnabled=false,requested=true,active=false,removed=false,lost=false,canvas:HTMLCanvasElement|undefined,mask:HTMLCanvasElement|undefined,texture:HTMLCanvasElement|undefined;
 let timer:ReturnType<typeof setTimeout>|undefined,revision=0,prior='',priorMask='',priorLight='',generation=0,upload=0,coverage=0;
 const status=map.getCanvas().dataset;
 if(typeof document!=='undefined'){
  const note=document.getElementById('sun-note');if(note){const label=document.createElement('label'),box=document.createElement('input');box.id='water-ripples';box.type='checkbox';box.checked=true;label.className='toggle';label.append(box,document.createTextNode(' Illustrative mapped-water ripples'));note.after(label);box.addEventListener('change',()=>{requested=box.checked;if(requested){if(eligible())schedule();}else hide('disabled');});}
 }
 // Source must actually contain a visible mapped `water` fill. No spill to
 // landcover, source waterway lines or arbitrary raster/GeoJSON water proxies.
 function providerVisible(){return (map.getStyle().layers??[]).some(l=>l.type==='fill'&&l.source==='openmaptiles'&&l['source-layer']==='water'&&l.layout?.visibility!=='none'&&!l.paint?.['fill-pattern']);}
 let shown=providerVisible();
 function eligible(){return !lost&&!removed&&requested&&terrainEnabled&&sun.elevation>5&&map.getZoom()>=MIN_ZOOM&&map.getTerrain()?.source==='atlas-dem'&&!!map.getSource('openmaptiles')&&shown;}
 function hide(reason:string){
  if(active&&map.getLayer(WATER_SURFACE_ID))map.setLayoutProperty(WATER_SURFACE_ID,'visibility','none');
  if(active)map.getSource<CanvasSource>(WATER_SURFACE_ID)?.pause();active=false;prior='';status.waterSurfaceState=reason;status.waterSurfacePolygons='0';
 }
 const schedule=()=>{if(timer!==undefined||removed||lost)return;timer=setTimeout(()=>{timer=undefined;refresh();},250);};
 function refresh(){
  if(!eligible()){hide(!requested?'disabled':'outside-local-daylight-view');return;}
  const center=map.getCenter(),frame=waterFrame(center.lng,center.lat);if(!frame){hide('invalid-projection');return;}
  const size=map.getCanvas().clientWidth>=640?768:384,key=[frame.key,size,revision].join('|'),next=[key,sun.elevation,sun.azimuth].join('|');if(next===prior)return;const start=performance.now();
  canvas??=document.createElement('canvas');mask??=document.createElement('canvas');
  if(key!==priorMask){
   let shapes:Shape[];try{shapes=collectWaterShapes(map.querySourceFeatures('openmaptiles',{sourceLayer:'water'}),frame);}catch{hide('source-unavailable');return;}
   coverage=shapes.length;
   mask.width=mask.height=canvas.width=canvas.height=size;
   const ctx=mask.getContext('2d');if(!ctx){hide('canvas-unavailable');return;}paintWaterMask(ctx,size,frame,shapes);priorMask=key;
  }
  if(!coverage){hide('no-supported-water-in-view');prior=next;return;}
  const ctx=canvas.getContext('2d');if(!ctx){hide('canvas-unavailable');return;}
  const light=[sun.elevation,sun.azimuth].join('|');
  if(light!==priorLight||!texture){texture??=document.createElement('canvas');texture.width=texture.height=TEXTURE_SIZE;const t=texture.getContext('2d');if(!t){hide('canvas-unavailable');return;}rippleTexture(t,sun);priorLight=light;}
  paintWaterRipples(ctx,mask,texture,size,frame);
  if(!map.getSource(WATER_SURFACE_ID))map.addSource(WATER_SURFACE_ID,{type:'canvas',canvas,animate:false,coordinates:frame.coordinates});
  const source=map.getSource<CanvasSource>(WATER_SURFACE_ID)!;
  if(!map.getLayer(WATER_SURFACE_ID)){
   map.addLayer({id:WATER_SURFACE_ID,type:'raster',source:WATER_SURFACE_ID,paint:{'raster-opacity':1,'raster-fade-duration':0}},overlayBefore(map.getStyle().layers??[],WATER_SURFACE_ID));repairOverlays(map);
  }
  source.setCoordinates(frame.coordinates);source.play();const token=++upload;
  map.once('render',()=>{if(token===upload&&map.getSource(WATER_SURFACE_ID)===source)source.pause();});
  if(!active)map.setLayoutProperty(WATER_SURFACE_ID,'visibility','visible');active=true;prior=next;
  status.waterSurfaceState='active';status.waterSurfacePolygons=String(coverage);status.waterSurfaceGeneration=String(++generation);status.waterSurfaceMilliseconds=(performance.now()-start).toFixed(2);
 }
 function moved(){if(!eligible()){if(active)hide(!requested?'disabled':'outside-local-daylight-view');return;}const c=map.getCenter(),f=waterFrame(c.lng,c.lat);if(f&&(!prior||!prior.startsWith(f.key+'|')))schedule();}
 map.on('moveend',moved);map.on('move',moved);
 map.on('resize',()=>{if(eligible())schedule();});
 map.on('sourcedata',e=>{if(e.sourceId==='openmaptiles'&&e.isSourceLoaded){revision++;if(eligible())schedule();}});
 map.on('terrain',()=>{if(eligible())schedule();else if(active)hide('outside-local-daylight-view');});
 map.on('styledata',()=>{const next=providerVisible();if(next===shown)return;shown=next;if(!shown)hide('provider-water-hidden');else if(eligible())schedule();});
 map.on('webglcontextlost',()=>{lost=true;active=false;prior='';status.waterSurfaceState='graphics-context-lost';status.waterSurfacePolygons='0';if(timer!==undefined)clearTimeout(timer);timer=undefined;});
 map.on('webglcontextrestored',()=>{lost=false;map.once('idle',()=>{if(map.getLayer(WATER_SURFACE_ID))map.removeLayer(WATER_SURFACE_ID);if(map.getSource(WATER_SURFACE_ID))map.removeSource(WATER_SURFACE_ID);if(eligible())schedule();});});
 map.on('remove',()=>{removed=true;if(timer!==undefined)clearTimeout(timer);timer=undefined;});
 return (next:Solar,enabled:boolean)=>{sun=next;terrainEnabled=enabled;if(eligible())schedule();else if(active)hide('outside-local-daylight-view');};
}
