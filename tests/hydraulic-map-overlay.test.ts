import test from 'node:test';
import assert from 'node:assert/strict';
import {hydraulicCropCorners,hydraulicDepthPixels,createHydraulicMapOverlay} from '../src/hydrology/hydraulic-map-overlay.ts';
import {floodTileCorners} from '../src/hazards/raster.ts';
import {tileCellLngLat} from '../src/hazards/dem.ts';

test('map crop is aligned to exact native DEM edges, not pixel centres',()=>{
 const base={x:3398,y:1933,z:12,x0:224,y0:0,width:32,height:32};
 const corners=hydraulicCropCorners(base);
 const ll=(x:number,y:number)=>{const p=tileCellLngLat(base.x,base.y,base.z,x-.5,y-.5);return [p.lng,p.lat];};
 assert.deepEqual(corners,[ll(224,0),ll(256,0),ll(256,32),ll(224,32)]);
 assert.deepEqual(corners[1],floodTileCorners(base.x,base.y,base.z)[1]);
 assert.deepEqual(hydraulicCropCorners({...base,x0:0,y0:0,width:256,height:256}),floodTileCorners(base.x,base.y,base.z));
 assert.throws(()=>hydraulicCropCorners({...base,x0:225}));
});
test('raster preserves numeric-grid order and explicitly colors dry, unknown, and relative wet depth',()=>{
 assert.deepEqual([...hydraulicDepthPixels(new Float64Array([0,NaN,.05,.1]),2,2,.1)],[102,93,69,255,90,90,90,255,95,165,233,255,35,110,215,255]);
 assert.throws(()=>hydraulicDepthPixels(new Float64Array(2),2,2,0));
});
test('map-unavailable path is explicit without fabricating a rendered overlay',()=>{
 const sink=createHydraulicMapOverlay(()=>undefined);
 sink.clear();
 assert.throws(()=>sink.show({x:3398,y:1933,z:12,x0:0,y0:0,width:1,height:1,depthM:new Float64Array([0]),maxDepthM:0,complete:false,elapsedS:10,durationS:100}),/Map style unavailable/);
});
