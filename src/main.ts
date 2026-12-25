import maplibregl, {type Map as GLMap,type GeoJSONSource,type MapLayerMouseEvent} from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import './style.css';
import {screening,solarPosition,type Point} from './geo';
import {Navigation} from './navigation';
import {sources} from './catalog';

const initial:Point={lng:118.75,lat:10.15};
type Mode='overview'|'walk'|'drive'|'fly';
let mode:Mode='overview', marker:maplibregl.Marker|undefined, point:Point=initial, map:GLMap;
let weatherController:AbortController|undefined, generation=0;
let lastLight='';
let navigation: Navigation|undefined;
const root=document.getElementById('app')!;
root.innerHTML=`<header class="bar"><a class="brand" href="./">HUXLEY <small>PALAWAN</small></a><div class="tag">Island digital twin <span>·</span> Public-data preview</div><div class="mode" role="group" aria-label="Navigation mode"><button data-mode="overview" class="active">Overview</button><button data-mode="walk">Walk</button><button data-mode="drive">Drive</button><button data-mode="fly">Fly</button></div></header><main><div id="map" aria-label="Interactive terrain map"></div><div class="map-message" id="map-status" role="status">Connecting to terrain and map providers…</div><aside><div class="aside-head"><p class="eyebrow">WORLD EXPLORER</p><h1>Palawan, Philippines</h1><p class="muted">Select a location on the map. Explore contiguous terrain and inspect source-backed geographic information.</p></div><section><h2>Navigate</h2><div class="places"><button data-place="118.7384,9.7392,14">Puerto Princesa</button><button data-place="119.3936,11.2020,13">El Nido</button><button data-place="120.2040,11.9970,12">Coron</button><button data-place="117.4766,8.7752,12">Brooke's Point</button><button data-place="118.3549,9.2299,12">Aborlan</button><button data-place="118.75,10.15,7">Island extent</button></div><p id="nav-help" class="muted">Drag to pan, wheel to zoom, right-drag to rotate/tilt. W/A/S/D move the view; Q/E turn.</p><p class="muted" role="status" id="travel-status">Loading navigation.</p><div class="pad" aria-label="Movement controls"><button data-key="q" title="Rotate left">↶</button><button data-key="w" title="Forward">↑</button><button data-key="e" title="Rotate right">↷</button><button data-key="a" title="Move left">←</button><button data-key="s" title="Backward">↓</button><button data-key="d" title="Move right">→</button></div></section><section><h2>Location probe</h2><div class="metrics"><div><label>Latitude</label><strong id="lat">—</strong></div><div><label>Longitude</label><strong id="lng">—</strong></div><div><label>DEM elevation</label><strong id="elevation">—</strong></div><div><label>Feature</label><strong id="feature">—</strong></div></div><p class="muted" id="feature-source">Click any point to inspect.</p></section><section><h2>Map layers</h2><label class="toggle"><input type="checkbox" id="terrain" checked/>Terrain in 3D</label><label class="toggle"><input type="checkbox" id="buildings" checked/>3D building footprints <small>height estimates possible</small></label><label class="toggle"><input type="checkbox" id="landcover" checked/>Vegetation / land cover</label><label class="toggle"><input type="checkbox" id="roads" checked/>Roads / transport</label><label class="toggle"><input type="checkbox" id="waterways" checked/>Waterways</label><label class="toggle"><input type="checkbox" id="pois" checked/>Places / mapped amenities</label></section><section><h2>Sunlight geometry</h2><label for="sun-date">Date and time, Philippine time (UTC+8)</label><input type="datetime-local" id="sun-date"/><div class="metrics"><div><label>Sun elevation</label><strong id="sun-elev">—</strong></div><div><label>Sun azimuth</label><strong id="sun-az">—</strong></div></div><p class="muted" id="sun-note">Geometric sun angle; no ray-traced shadows or solar-yield estimate.</p></section><section><h2>Low-elevation screening</h2><label for="flood-level">Selected elevation threshold (m above DEM datum)</label><div class="range"><input type="range" id="flood-level" min="0" max="50" step="1" value="5"/><output id="level">5 m</output></div><div id="flood-result" class="callout" role="status">Select a location.</div><p class="muted">Point comparison only. Does not model flood connectivity, rainfall, tides, storm surge, defenses or vertical datum differences. Not for evacuation, engineering or property decisions.</p></section><section><h2>Weather model</h2><button id="weather-btn">Fetch weather at probe</button><div id="weather" class="callout" role="status">Not yet requested.</div><p class="muted">Open-Meteo public model output; potentially delayed. Non-commercial service limits apply.</p></section><section><h2>Sources & coverage</h2><p class="muted">Mapped and reference-only information are explicitly distinguished. Unavailable does not mean absent in the real world.</p><div id="sources"></div></section></aside></main>`;
function el<T extends HTMLElement=HTMLElement>(id:string):T{return document.getElementById(id) as T;}
function write(id:string,value:string){el(id).textContent=value;}
const catalog=el('sources');
for(const source of sources){const item=document.createElement('article');item.className='source';const heading=document.createElement('div');const name=document.createElement(source.url?'a':'strong');name.textContent=source.name;if(name instanceof HTMLAnchorElement&&source.url){name.href=source.url;name.target='_blank';name.rel='noopener noreferrer';}const badge=document.createElement('span');badge.className='badge '+source.status;badge.textContent=source.status;heading.append(name,badge);const detail=document.createElement('p');detail.textContent=source.detail;item.append(heading,detail);catalog.append(item);}
const themes={landcover:['landcover','landuse'], roads:['transportation','transportation_name'],waterways:['waterway'],pois:['poi','place']};
function mapStatus(v:string){write('map-status',v);}
const input=el<HTMLInputElement>('sun-date');
input.value=new Date(Date.now()+8*3600000).toISOString().slice(0,16);
function updateSun(){
 const time=new Date(input.value+'+08:00');if(Number.isNaN(time.getTime()))return;
 const sun=solarPosition(time,point);write('sun-elev',sun.elevation.toFixed(1)+'°');write('sun-az',sun.azimuth.toFixed(1)+'°');
 write('sun-note',sun.elevation<=0?'Sun below horizon. Building light is illustrative; no ray-traced shadows.':'Geometric sun angle drives building shading. No ray-traced shadows or solar-yield estimate.');
 const lightKey=input.value+'|'+point.lat+'|'+point.lng;if(map?.isStyleLoaded()&&lastLight!==lightKey){lastLight=lightKey;map.setLight({anchor:'map',position:[1.5,sun.azimuth,Math.max(0,Math.min(90,90-sun.elevation))],color:sun.elevation>0?'#fff1d8':'#99badd',intensity:sun.elevation>0?0.65:0.16});}
}
function updateProbe(){
 write('lat',point.lat.toFixed(5)+'°');write('lng',point.lng.toFixed(5)+'°');
 let terrain:number|null=null;
 if(map?.getTerrain()){const n=map.queryTerrainElevation([point.lng,point.lat]);if(typeof n==='number'&&Number.isFinite(n))terrain=n;}
 write('elevation',terrain===null?'Unavailable':terrain.toFixed(1)+' m');
 const l=Number(el<HTMLInputElement>('flood-level').value);write('level',l+' m');write('flood-result',screening(terrain,l));updateSun();
}
function selectPoint(p:Point,event?:MapLayerMouseEvent){
  point=p;generation++;weatherController?.abort();write('weather','Not yet requested for this point.');
  if(!marker)marker=new maplibregl.Marker({color:'#f2b45d'}).setLngLat([p.lng,p.lat]).addTo(map);else marker.setLngLat([p.lng,p.lat]);
  write('feature','Map point');write('feature-source','No mapped feature selected.');
  if(event){const features=map.queryRenderedFeatures(event.point).filter(f=>f.properties?.name||f.properties?.class||f.properties?.type);const f=features[0];if(f){const props=f.properties??{};write('feature',String(props.name??props.class??props.type));write('feature-source','OSM vector feature · '+String(f.sourceLayer??f.layer.id));}}
  updateProbe();
}
function modeSet(next:Mode){if(!navigation)return;mode=next;document.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach(b=>{b.classList.toggle('active',b.dataset.mode===next);b.setAttribute('aria-pressed',String(b.dataset.mode===next));});
 navigation.reset(next);
 write('nav-help',next==='overview'?'Drag to pan, wheel to zoom, right-drag to rotate/tilt. W/A/S/D move the view; Q/E turn.':next==='drive'?'Select near a road, then W/A/S/D to drive and Q/E to turn. Snaps to loaded mapped eligible road lines; no vehicle physics or legal routing.':'W/A/S/D move; Q/E turn. Terrain-relative camera based on the loaded DEM, not collision-safe first-person simulation.');
}
function move(key:string,dt:number){navigation?.step(key,dt);}
const keyset=new Set<string>();let last=0;
function frame(now:number){const delta=last?Math.min((now-last)/1000,0.06):0;last=now;keyset.forEach(k=>move(k,delta));requestAnimationFrame(frame);}
document.addEventListener('keydown',e=>{if((e.target as HTMLElement).closest('input,button,select,textarea,a'))return;const key=e.key.toLowerCase();if('wasdqe'.includes(key)&&key.length===1){e.preventDefault();keyset.add(key);}});
document.addEventListener('keyup',e=>keyset.delete(e.key.toLowerCase()));window.addEventListener('blur',()=>keyset.clear());
document.querySelectorAll<HTMLButtonElement>('[data-key]').forEach(b=>{b.addEventListener('pointerdown',e=>{b.setPointerCapture(e.pointerId);if(b.dataset.key)keyset.add(b.dataset.key);});for(const evt of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(evt,()=>{if(b.dataset.key)keyset.delete(b.dataset.key);});b.addEventListener('click',e=>{if(e.detail===0&&b.dataset.key)move(b.dataset.key,.25);});});
document.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach(b=>b.addEventListener('click',()=>modeSet(b.dataset.mode as Mode)));
document.querySelectorAll<HTMLButtonElement>('[data-place]').forEach(b=>b.addEventListener('click',()=>{const [lng,lat,zoom]=b.dataset.place!.split(',').map(Number);if(!navigation)return;navigation.pauseAtMap();map.flyTo({center:[lng,lat],zoom,pitch:zoom<10?40:55,duration:1400});selectPoint({lng,lat});}));
function toggleLayers(id:keyof typeof themes){const visible=el<HTMLInputElement>(id).checked?'visible':'none';for(const layer of map.getStyle().layers??[]){if('source-layer' in layer&&themes[id].includes(layer['source-layer']??''))map.setLayoutProperty(layer.id,'visibility',visible);}}
for(const id of Object.keys(themes) as (keyof typeof themes)[])el(id).addEventListener('change',()=>{if(map?.isStyleLoaded())toggleLayers(id);});
el('terrain').addEventListener('change',()=>{navigation?.pauseAtMap();if(map?.getSource('atlas-dem'))map.setTerrain(el<HTMLInputElement>('terrain').checked?{source:'atlas-dem',exaggeration:1}:null);updateProbe();});
el('buildings').addEventListener('change',()=>{if(map?.getLayer('atlas-buildings'))map.setLayoutProperty('atlas-buildings','visibility',el<HTMLInputElement>('buildings').checked?'visible':'none');});
input.addEventListener('change',updateSun);el('flood-level').addEventListener('input',updateProbe);
el('weather-btn').addEventListener('click',async()=>{const requestGeneration=generation;weatherController?.abort();weatherController=new AbortController();write('weather','Requesting model data…');try{const u=new URL('https://api.open-meteo.com/v1/forecast');u.search=new URLSearchParams({latitude:String(point.lat),longitude:String(point.lng),current:'temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m,wind_direction_10m',timezone:'Asia/Manila'}).toString();const response=await fetch(u,{signal:AbortSignal.any([weatherController.signal,AbortSignal.timeout(15000)])});if(!response.ok)throw Error('Service '+response.status);const data=await response.json(), c=data.current, units=data.current_units;if(requestGeneration!==generation)return;if(!c||!units)throw Error('Unexpected weather response');write('weather',[c.time+' PHT',`Temperature ${c.temperature_2m??'—'} ${units.temperature_2m}`,`Humidity ${c.relative_humidity_2m??'—'}%`,`Precipitation ${c.precipitation??'—'} ${units.precipitation}`,`Wind ${c.wind_speed_10m??'—'} ${units.wind_speed_10m}, from ${c.wind_direction_10m??'—'}°`].join('\n'));}catch(err){if(requestGeneration===generation&&!(err instanceof DOMException&&err.name==='AbortError'))write('weather','Weather unavailable: '+(err instanceof Error?err.message:'request failed'));}});
try {map=new maplibregl.Map({container:'map',style:'https://tiles.openfreemap.org/styles/liberty',center:[initial.lng,initial.lat],zoom:7.5,pitch:45,bearing:-20,maxPitch:85,maxZoom:22,attributionControl:{compact:true}});map.addControl(new maplibregl.NavigationControl(),'top-right');map.addControl(new maplibregl.ScaleControl({unit:'metric'}),'bottom-left');
map.on('error',e=>{console.warn('Map provider error',e.error);mapStatus('A map resource is unavailable; displayed coverage may be incomplete.');});
map.on('load',()=>{
 map.addSource('atlas-dem',{type:'raster-dem',tiles:['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],encoding:'terrarium',tileSize:256,maxzoom:15,attribution:'Elevation: <a href="https://registry.opendata.aws/terrain-tiles/">AWS Terrain Tiles</a>'});
 if(el<HTMLInputElement>('terrain').checked)map.setTerrain({source:'atlas-dem',exaggeration:1});
 const building=map.getStyle().layers?.find(l=>'source-layer' in l&&l['source-layer']==='building'&&l.type==='fill');
 if(building&&'source' in building&&typeof building.source==='string'){
  map.addLayer({id:'atlas-buildings',source:building.source,'source-layer':'building',type:'fill-extrusion',minzoom:13,paint:{'fill-extrusion-color':'#d0c7b8','fill-extrusion-height':['max',0,['to-number',['get','render_height'],0]],'fill-extrusion-base':['max',0,['to-number',['get','render_min_height'],0]],'fill-extrusion-opacity':0.92}},map.getStyle().layers?.find(l=>l.type==='symbol')?.id);
  map.setLayoutProperty('atlas-buildings','visibility',el<HTMLInputElement>('buildings').checked?'visible':'none');
 } else {el<HTMLInputElement>('buildings').disabled=true;}
 for(const id of Object.keys(themes) as (keyof typeof themes)[])toggleLayers(id);
 navigation=new Navigation(map,status=>write('travel-status',status));write('travel-status','Ready to explore.');selectPoint(initial);mapStatus('Map connected · select a point');requestAnimationFrame(frame);
 });
 map.on('dragstart',()=>navigation?.pauseAtMap());map.on('click',e=>selectPoint(e.lngLat,e));map.on('idle',updateProbe);
}catch(err){mapStatus('Map could not start; your browser may lack WebGL support. Sources remain available.');console.error(err);}
