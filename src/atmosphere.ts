// @ts-ignore Node strip-types tests require the explicit source extension; Vite resolves it.
import {overlayBefore,repairOverlays} from './overlay-order.ts';
import type {Map as GLMap,SkySpecification,LightSpecification} from 'maplibre-gl';
export const SHADE_ID='huxley-dem-hillshade';
export const atmosphereNotice='Illustrative daylight and distance haze, driven by the geometric solar position, with locally shaded real DEM terrain. Provider mapped water fills mask terrain hillshade where available; water may still drape over bathymetric DEM geometry rather than a physically flat water surface. No cast shadows, measured atmospheric conditions, volumetric clouds, underwater lighting or physically based material calibration.';
type Sun={elevation:number;azimuth:number};
type RGB=[number,number,number];
type Palette={sky:RGB;horizon:RGB;fog:RGB;light:RGB;intensity:number;shade:number};
const palettes:{el:number;p:Palette}[]=[
 {el:-18,p:{sky:[7,15,34],horizon:[23,29,47],fog:[18,29,46],light:[118,145,192],intensity:.10,shade:0}},
 {el:-6,p:{sky:[30,53,95],horizon:[95,66,92],fog:[92,81,110],light:[159,167,212],intensity:.19,shade:0}},
 {el:0,p:{sky:[89,146,196],horizon:[248,158,111],fog:[211,165,147],light:[255,179,113],intensity:.38,shade:.12}},
 {el:15,p:{sky:[94,174,233],horizon:[232,218,188],fog:[208,222,226],light:[255,227,192],intensity:.73,shade:.4}},
 {el:90,p:{sky:[64,153,225],horizon:[211,233,250],fog:[205,227,240],light:[255,249,235],intensity:.84,shade:.26}},
];
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
const rgb=(p:RGB)=>'#'+p.map(c=>Math.round(c).toString(16).padStart(2,'0')).join('');
const mix=(a:RGB,b:RGB,t:number):RGB=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];
export function daylight(sun:Sun):{sky:SkySpecification;light:LightSpecification;shade:number;direction:number;altitude:number}{
 if(!Number.isFinite(sun.elevation)||!Number.isFinite(sun.azimuth))throw Error('Invalid solar geometry');
 const el=Math.max(-18,Math.min(90,sun.elevation));
 let index=palettes.findIndex(x=>x.el>=el); if(index<1)index=1;
 const a=palettes[index-1],b=palettes[index],t=(el-a.el)/(b.el-a.el),m=(k:'sky'|'horizon'|'fog'|'light')=>rgb(mix(a.p[k],b.p[k],t));
 const azimuth=((sun.azimuth%360)+360)%360;
 return {
  sky:{'sky-color':m('sky'),'horizon-color':m('horizon'),'fog-color':m('fog'),'fog-ground-blend':.18,'horizon-fog-blend':.57,'sky-horizon-blend':.54,'atmosphere-blend':.8},
  light:{anchor:'map',position:[1.5,azimuth,Math.max(0,90-Math.max(0,el))],color:m('light'),intensity:lerp(a.p.intensity,b.p.intensity,t)},
  shade:lerp(a.p.shade,b.p.shade,t),direction:Math.min(359,azimuth),altitude:Math.max(0,el)
 };
}
/** Same map DEM, no additional network endpoint or generated mesh. */
export function installAtmosphere(map:GLMap,demSource='atlas-dem'): (sun:Sun,terrainEffects?:boolean)=>void {
 if(!map.getSource(demSource))throw Error('Terrain source required');
 if(!map.getLayer(SHADE_ID)){
  const before=overlayBefore(map.getStyle().layers??[],SHADE_ID);
  map.addLayer({id:SHADE_ID,type:'hillshade',source:demSource,paint:{
    'hillshade-method':'basic','hillshade-illumination-anchor':'map','hillshade-shadow-color':'#263c46','hillshade-highlight-color':'#fff5dc','hillshade-accent-color':'#354d4c','hillshade-exaggeration':0
  }},before);
  repairOverlays(map);
 }
 let prior='';
 return (sun,terrainEffects=true)=>{
  const p=daylight(sun),next=JSON.stringify([p,terrainEffects]);
  if(prior===next)return;prior=next;
  map.setSky(p.sky);map.setLight(p.light);
  if(map.getLayer(SHADE_ID)){
    map.setPaintProperty(SHADE_ID,'hillshade-illumination-direction',p.direction);
    map.setPaintProperty(SHADE_ID,'hillshade-illumination-altitude',p.altitude);
    map.setPaintProperty(SHADE_ID,'hillshade-exaggeration',terrainEffects?p.shade:0);
  }
 };
}
