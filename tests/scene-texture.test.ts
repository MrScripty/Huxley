import assert from 'node:assert/strict';
import test from 'node:test';
import type {Map as GLMap} from 'maplibre-gl';
import {imageryBrightness,sceneTextureBrightness,updateSceneTextureBrightness,detailTextureId} from '../src/scene-texture.ts';
test('illustrative source brightness grows smoothly from night to day and is bounded',()=>{
 assert.equal(imageryBrightness(-30),.36);assert.equal(imageryBrightness(0),.65);assert.equal(imageryBrightness(90),.96);
 let old=0;for(let x=-18;x<=60;x++){const n=imageryBrightness(x);assert.ok(n>=old&&n>=.36&&n<=.96);old=n;}
});
test('light modifies only Sentinel display textures, caches same state and initializes later layers',()=>{
 const writes:unknown[][]=[];const style={layers:[{id:detailTextureId,type:'raster'},{id:'huxley-sentinel-regional-N09E118',type:'raster'},{id:'huxley-worldcover-2021-0-0',type:'raster'},{id:'huxley-rainfall',type:'raster'}]};
 const map={getStyle:()=>style,setPaintProperty:(...v:unknown[])=>writes.push(v)} as unknown as GLMap;
 assert.equal(sceneTextureBrightness(map),.96);updateSceneTextureBrightness(map,-18);
 assert.deepEqual(writes,[[detailTextureId,'raster-brightness-max',.36],['huxley-sentinel-regional-N09E118','raster-brightness-max',.36]]);
 updateSceneTextureBrightness(map,-18);assert.equal(writes.length,2);assert.equal(sceneTextureBrightness(map),.36);
});
