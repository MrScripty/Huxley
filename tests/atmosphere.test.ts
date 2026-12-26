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
import {waterNormal,waterTexture,waterTextureLayer,isSourceWater,WATER_PATTERN,CALM_WATER_PATTERN} from '../src/scene-water.ts';
import type {Map as GLMap,FillLayerSpecification,LayerSpecification} from 'maplibre-gl';
import {validateStyleMin} from '@maplibre/maplibre-gl-style-spec';
test('decorative microfacet normals wrap, have unit length and respond to geometric solar direction',()=>{
 for(const x of [0,.13,.54,.92])for(const y of [0,.21,.53,.96]){
  const a=waterNormal(x,y),b=waterNormal(x+1,y),c=waterNormal(x,y+1);
  assert.ok(Math.abs(Math.hypot(...a)-1)<1e-12);assert.ok(a[2]>0);
  assert.ok(a.every((n,i)=>Math.abs(n-b[i])<1e-12&&Math.abs(n-c[i])<1e-12));
 }
 const morning=waterTexture([25,105,134],30,90),west=waterTexture([25,105,134],30,270),night=waterTexture([25,105,134],-15,90);
 assert.deepEqual(morning,waterTexture([25,105,134],30,90));
 assert.notDeepEqual(morning.data,west.data);assert.notDeepEqual(morning.data,night.data);
 assert.equal(morning.data.length,128*128*4);
 const red=morning.data.filter((_,i)=>i%4===0);assert.ok(Math.max(...red)-Math.min(...red)>25);
 assert.ok(morning.data.every((n,i)=>i%4!==3||n===255));
});
test('texture uses exact source/filter and bounded scale; other fill geometry is not decorated',()=>{
 const water:FillLayerSpecification={id:'water',source:'openmaptiles','source-layer':'water',type:'fill',filter:['==',['get','class'],'lake'],maxzoom:21};
 assert.ok(isSourceWater(water));assert.ok(!isSourceWater({...water,'source-layer':'landcover'}));assert.ok(!isSourceWater({...water,source:'other'}));
 const layer=waterTextureLayer(water);assert.deepEqual(layer.filter,water.filter);assert.equal(layer.source,water.source);assert.equal(layer['source-layer'],'water');assert.equal(layer.minzoom,12);assert.equal(layer.maxzoom,21);
 assert.deepEqual(layer.paint?.['fill-pattern'],['match',['get','class'],['lake','river','reservoir'],CALM_WATER_PATTERN,WATER_PATTERN]);assert.ok(!isSourceWater(layer));
 const style={version:8,sources:{openmaptiles:{type:'vector',tiles:['https://example.test/{z}/{x}/{y}.pbf']}},layers:[water,layer]};
 assert.deepEqual(validateStyleMin(style as Parameters<typeof validateStyleMin>[0]),[]);
});
test('night and disabled terrain make basic hillshade genuinely transparent, water material updates bounded image',()=>{
 const water:FillLayerSpecification={id:'water',source:'openmaptiles','source-layer':'water',type:'fill'};
 const layers:LayerSpecification[]=[{id:'background',type:'background'},water];
 const properties=new Map<string,unknown>();let added=0,updates=0;const imageIds=new Set<string>();
 const map={getSource:()=>({}),getPaintProperty:()=> '#abc',getLayer:(id:string)=>layers.find(l=>l.id===id),getStyle:()=>({layers:[...layers]}),addLayer:(l:LayerSpecification)=>layers.push(l),moveLayer:()=>{},setSky:()=>{},setLight:()=>{},setPaintProperty:(id:string,key:string,value:unknown)=>properties.set(id+':'+key,value),hasImage:(id:string)=>imageIds.has(id),addImage:(id:string)=>{imageIds.add(id);added++;},updateImage:()=>{updates++;}} as unknown as GLMap;
 const set=installAtmosphere(map);
 set({elevation:-12,azimuth:40});assert.equal(added,2);assert.equal(properties.get(SHADE_ID+':hillshade-shadow-color'),'rgba(31,49,54,0.000)');
 set({elevation:30,azimuth:90});assert.equal(updates,2);assert.equal(properties.get(SHADE_ID+':hillshade-illumination-direction'),90);assert.ok(Number(properties.get(SHADE_ID+':hillshade-exaggeration'))>.5);
 set({elevation:30,azimuth:90});assert.equal(updates,2);assert.equal(layers.filter(l=>l.id.startsWith('huxley-water-texture-')).length,1);
 set({elevation:30,azimuth:90},false);assert.equal(properties.get(SHADE_ID+':hillshade-shadow-color'),'rgba(0,0,0,0)');assert.equal(properties.get(SHADE_ID+':hillshade-highlight-color'),'rgba(0,0,0,0)');assert.equal(properties.get(SHADE_ID+':hillshade-exaggeration'),0);assert.equal(properties.get('background:background-color'),'#abc');
});
