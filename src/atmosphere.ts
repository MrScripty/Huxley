import {directVisualIntensity,solarVisualBrightness} from './solar-light.ts';
import {overlayBefore,repairOverlays} from './overlay-order.ts';
import {installWaterMaterial,type RGB} from './scene-water.ts';
import {groundShadowNotice,installBuildingGroundShadows} from './building-ground-shadow.ts';
import {installWaterSurface,waterSurfaceNotice} from './water-surface.ts';
import type {Map as GLMap,SkySpecification,LightSpecification} from 'maplibre-gl';
export const SHADE_ID='huxley-dem-hillshade';
export const atmosphereNotice='Illustrative daylight with diffuse fill approximation, mapped-water color and distance haze are driven by geometric solar position. Real DEM terrain is directionally shaded; authentic historical image textures may be displayed above native mapped water fills. Illustrative water shading may drape over bathymetric geometry. No measured waves, measured atmospheric conditions, volumetric clouds, underwater lighting or physically based material calibration. '+groundShadowNotice+' '+waterSurfaceNotice;
type Sun={elevation:number;azimuth:number};
type Palette={sky:RGB;horizon:RGB;fog:RGB;light:RGB;water:RGB;background:RGB;shade:number;shadowAlpha:number;highlightAlpha:number};
const palettes:{el:number;p:Palette}[]=[
 {el:-18,p:{sky:[8,18,37],horizon:[34,45,64],fog:[28,45,62],light:[139,163,214],water:[21,45,61],background:[101,108,102],shade:0,shadowAlpha:0,highlightAlpha:0}},
 {el:-6,p:{sky:[29,55,96],horizon:[113,87,107],fog:[94,99,126],light:[173,175,213],water:[33,62,80],background:[118,125,116],shade:0,shadowAlpha:0,highlightAlpha:0}},
 {el:0,p:{sky:[71,121,174],horizon:[246,153,110],fog:[201,155,141],light:[255,181,116],water:[57,94,106],background:[164,162,143],shade:0,shadowAlpha:0,highlightAlpha:0}},
 {el:15,p:{sky:[74,158,220],horizon:[232,216,188],fog:[204,218,219],light:[255,231,202],water:[32,108,133],background:[214,211,190],shade:.56,shadowAlpha:.55,highlightAlpha:.15}},
 {el:45,p:{sky:[57,153,218],horizon:[195,224,238],fog:[189,220,232],light:[255,247,230],water:[28,111,139],background:[221,221,201],shade:.67,shadowAlpha:.57,highlightAlpha:.20}},
 {el:90,p:{sky:[54,141,210],horizon:[188,224,245],fog:[184,217,235],light:[255,250,240],water:[32,117,145],background:[225,224,204],shade:.68,shadowAlpha:.55,highlightAlpha:.13}},
];
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
const rgb=(p:RGB)=>'#'+p.map(c=>Math.round(c).toString(16).padStart(2,'0')).join('');
const mix=(a:RGB,b:RGB,t:number):RGB=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];
const rgba=(p:RGB,a:number)=>`rgba(${p.join(',')},${a.toFixed(3)})`;
export function daylight(sun:Sun):{sky:SkySpecification;light:LightSpecification;shade:number;direction:number;altitude:number;water:RGB;background:string;shadowColor:string;highlightColor:string}{
 if(!Number.isFinite(sun.elevation)||!Number.isFinite(sun.azimuth))throw Error('Invalid solar geometry');
 const el=Math.max(-18,Math.min(90,sun.elevation));
 let index=palettes.findIndex(x=>x.el>=el); if(index<1)index=1;
 const a=palettes[index-1],b=palettes[index],t=(el-a.el)/(b.el-a.el),m=(k:'sky'|'horizon'|'fog'|'light'|'water'|'background')=>mix(a.p[k],b.p[k],t),n=(k:'shade'|'shadowAlpha'|'highlightAlpha')=>lerp(a.p[k],b.p[k],t);
 const azimuth=((sun.azimuth%360)+360)%360;
 return {
  sky:{'sky-color':rgb(m('sky')),'horizon-color':rgb(m('horizon')),'fog-color':rgb(m('fog')),'fog-ground-blend':.16,'horizon-fog-blend':.60,'sky-horizon-blend':.64,'atmosphere-blend':.8},
  // Directional illumination, with light at the real solar altitude above the
  // horizon and only an ambient legibility approximation at night.
  light:{anchor:'map',position:[1.5,azimuth,90-el],color:rgb(m('light')),intensity:directVisualIntensity(solarVisualBrightness(el))},
  shade:n('shade'),direction:Math.min(359,azimuth),altitude:Math.max(0,el),water:m('water').map(Math.round) as RGB,background:rgb(m('background')),
  shadowColor:rgba([31,49,54],n('shadowAlpha')),highlightColor:rgba(m('light').map(Math.round) as RGB,n('highlightAlpha'))
 };
}
/** Same map DEM and provider water geometry; no additional network endpoint. */
export function installAtmosphere(map:GLMap,demSource='atlas-dem'): (sun:Sun,terrainEffects?:boolean)=>void {
 if(!map.getSource(demSource))throw Error('Terrain source required');
 if(!map.getLayer(SHADE_ID)){
  const before=overlayBefore(map.getStyle().layers??[],SHADE_ID);
  map.addLayer({id:SHADE_ID,type:'hillshade',source:demSource,paint:{
    'hillshade-method':'basic','hillshade-illumination-anchor':'map','hillshade-shadow-color-transition':{duration:0,delay:0},'hillshade-highlight-color-transition':{duration:0,delay:0},'hillshade-exaggeration-transition':{duration:0,delay:0},'hillshade-shadow-color':'rgba(0,0,0,0)','hillshade-highlight-color':'rgba(0,0,0,0)','hillshade-accent-color':'rgba(0,0,0,0)','hillshade-exaggeration':0
  }},before);
  repairOverlays(map);
 }
 const material=installWaterMaterial(map);
 const shadows=installBuildingGroundShadows(map);
 const waterSurface=installWaterSurface(map);
 const background=map.getStyle().layers?.find(l=>l.type==='background'&&l.id==='background'&&!l.paint?.['background-pattern']);
 const originalBackground=background?map.getPaintProperty(background.id,'background-color'):undefined;
 let prior='';
 return (sun,terrainEffects=true)=>{
  const p=daylight(sun),next=JSON.stringify([p,terrainEffects]);
  if(prior===next)return;prior=next;
  map.setSky(p.sky);map.setLight(p.light);shadows(sun,terrainEffects);
  if(background&&map.getLayer(background.id)){map.setPaintProperty(background.id,'background-color-transition',{duration:0,delay:0});map.setPaintProperty(background.id,'background-color',terrainEffects?p.background:originalBackground);}
  material(p.water);waterSurface(sun,terrainEffects);
  if(map.getLayer(SHADE_ID)){
    map.setPaintProperty(SHADE_ID,'hillshade-illumination-direction',p.direction);
    map.setPaintProperty(SHADE_ID,'hillshade-illumination-altitude',p.altitude);
    map.setPaintProperty(SHADE_ID,'hillshade-exaggeration',terrainEffects?p.shade:0);
    // A basic hillshade with exaggeration 0 can still paint flat ground.
    // Transparent directional colors explicitly turn it off (night/toggle).
    map.setPaintProperty(SHADE_ID,'hillshade-shadow-color',terrainEffects?p.shadowColor:'rgba(0,0,0,0)');
    map.setPaintProperty(SHADE_ID,'hillshade-highlight-color',terrainEffects?p.highlightColor:'rgba(0,0,0,0)');
  }
 };
}
