import assert from 'node:assert/strict';
import test from 'node:test';
import {daylight} from '../src/atmosphere.ts';
test('solar-driven appearance changes continuously from twilight to midday',()=>{
 const midnight=daylight({elevation:-40,azimuth:90}),midday=daylight({elevation:85,azimuth:270});
 assert.ok(Number(midnight.light.intensity)<Number(midday.light.intensity));assert.equal(midnight.shade,0);assert.ok(midday.shade>0);
 assert.equal(midnight.altitude,0);assert.equal(midday.direction,270);
 assert.notEqual(midnight.sky['sky-color'],midday.sky['sky-color']);
 const a=daylight({elevation:14.999,azimuth:90}),b=daylight({elevation:15.0001,azimuth:90});
 assert.ok(Math.abs(Number(a.light.intensity)-Number(b.light.intensity))<0.001);
});
test('normalizes azimuth and refuses invalid geometry',()=>{
 assert.equal(daylight({elevation:30,azimuth:-90}).direction,270);
 assert.equal(daylight({elevation:100,azimuth:720}).altitude,90);
 assert.throws(()=>daylight({elevation:NaN,azimuth:0}));
});
import {installAtmosphere,SHADE_ID} from '../src/atmosphere.ts';
import {isSourceWater,installWaterMaterial} from '../src/scene-water.ts';
import type {Map as GLMap,FillLayerSpecification,LayerSpecification} from 'maplibre-gl';
test('only native mapped water and waterways get a solar-driven color, no new geometry or texture',()=>{
 const water:FillLayerSpecification={id:'water',source:'openmaptiles','source-layer':'water',type:'fill'};
 const patterned:FillLayerSpecification={...water,id:'water-pattern',paint:{'fill-pattern':'provider-owned'}};
 const land:FillLayerSpecification={...water,id:'land','source-layer':'landcover'};
 const custom:FillLayerSpecification={...water,id:'other',source:'other'};
 const stream:LayerSpecification={id:'stream',source:'openmaptiles','source-layer':'waterway',type:'line'};
 const layers=[water,patterned,land,custom,stream],properties=new Map<string,unknown>();
 assert.ok(isSourceWater(water));assert.ok(!isSourceWater(land));assert.ok(!isSourceWater(custom));
 const map={getStyle:()=>({layers}),getLayer:(id:string)=>layers.find(l=>l.id===id),setPaintProperty:(id:string,key:string,value:unknown)=>properties.set(id+':'+key,value)} as unknown as GLMap;
 const set=installWaterMaterial(map);set([30,109,136]);
 assert.equal(properties.size,4);assert.equal(properties.get('water:fill-color'),'rgb(30,109,136)');assert.equal(properties.get('stream:line-color'),'rgb(30,109,136)');
 set([21,45,61]);assert.equal(properties.get('water:fill-color'),'rgb(21,45,61)');assert.equal(properties.get('stream:line-color'),'rgb(21,45,61)');
});
test('night and disabled terrain make basic hillshade genuinely transparent, native water updates immediately',()=>{
 const water:FillLayerSpecification={id:'water',source:'openmaptiles','source-layer':'water',type:'fill'};
 const layers:LayerSpecification[]=[{id:'background',type:'background'},water];
 const properties=new Map<string,unknown>();
 const map={on:()=>{},getCanvas:()=>({dataset:{}}),getZoom:()=>7,getTerrain:()=>null,getSource:()=>({}),getPaintProperty:()=> '#abc',getLayer:(id:string)=>layers.find(l=>l.id===id),getStyle:()=>({layers:[...layers]}),addLayer:(l:LayerSpecification)=>layers.push(l),moveLayer:()=>{},setSky:()=>{},setLight:()=>{},setPaintProperty:(id:string,key:string,value:unknown)=>properties.set(id+':'+key,value)} as unknown as GLMap;
 const set=installAtmosphere(map);
 set({elevation:-12,azimuth:40});assert.equal(properties.get(SHADE_ID+':hillshade-shadow-color'),'rgba(31,49,54,0.000)');
 const night=properties.get('water:fill-color');
 set({elevation:30,azimuth:90});assert.notEqual(properties.get('water:fill-color'),night);assert.equal(properties.get(SHADE_ID+':hillshade-illumination-direction'),90);assert.ok(Number(properties.get(SHADE_ID+':hillshade-exaggeration'))>.5);assert.equal(layers.length,3);
 set({elevation:30,azimuth:90},false);assert.equal(properties.get(SHADE_ID+':hillshade-shadow-color'),'rgba(0,0,0,0)');assert.equal(properties.get(SHADE_ID+':hillshade-highlight-color'),'rgba(0,0,0,0)');assert.equal(properties.get(SHADE_ID+':hillshade-exaggeration'),0);assert.equal(properties.get('background:background-color'),'#abc');
});

import {solarVisualBrightness,directVisualIntensity} from '../src/solar-light.ts';
test('daylight patterned façade fill is bounded without changing solar direction or vegetation brightness',()=>{
 for(const [elevation,old] of [[-18,.18],[-6,.27],[0,.44],[15,.88],[45,.96],[90,.92]]){
  assert.ok(Math.abs(solarVisualBrightness(elevation)-old)<1e-12);
  const d=daylight({elevation,azimuth:115});
  assert.deepEqual(d.light.position,[1.5,115,90-elevation]);
  assert.equal(d.light.intensity,directVisualIntensity(old));
  if(elevation>=15){assert.ok(Number(d.light.intensity)>.6);assert.ok(1-Number(d.light.intensity)>.3);}
  else assert.equal(d.light.intensity,old);
 }
 assert.ok(Math.abs(directVisualIntensity(.44+1e-6)-directVisualIntensity(.44-1e-6))<1e-5);
});
