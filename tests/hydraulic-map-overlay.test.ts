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

test('map sink adds one nearest-sampled native image, then removes both layer and source',()=>{
 const layers=new Map<string,any>(),sources=new Map<string,any>();
 const map={getLayer:(id:string)=>layers.get(id),getSource:(id:string)=>sources.get(id),removeLayer:(id:string)=>layers.delete(id),removeSource:(id:string)=>sources.delete(id),isStyleLoaded:()=>true,getStyle:()=>({layers:[]}),addLayer:(layer:any)=>layers.set(layer.id,layer),addSource:(id:string,source:any)=>sources.set(id,source)};
 let image:Uint8ClampedArray|undefined;
 const descriptor=Object.getOwnPropertyDescriptor(globalThis,'document');
 Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement:()=>({width:0,height:0,getContext:()=>({createImageData:(w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData:(i:{data:Uint8ClampedArray})=>{image=i.data}}),toDataURL:()=> 'data:image/png;base64,fixture'})}});
 try {
  const g={x:3398,y:1933,z:12,x0:4,y0:8,width:2,height:2,depthM:new Float64Array([0,NaN,.05,.1]),maxDepthM:.1,complete:false,elapsedS:10,durationS:100};
  const sink=createHydraulicMapOverlay(()=>map as any);
  sink.show(g);assert.equal(layers.size,1);assert.equal(sources.size,1);
  assert.deepEqual(sources.get('huxley-rain-depth').coordinates,hydraulicCropCorners(g));
  assert.equal(layers.get('huxley-rain-depth-raster').paint['raster-resampling'],'nearest');
  assert.deepEqual(image,hydraulicDepthPixels(g.depthM,2,2,.1));
  sink.clear();assert.equal(layers.size,0);assert.equal(sources.size,0);
 } finally {if(descriptor)Object.defineProperty(globalThis,'document',descriptor);else Reflect.deleteProperty(globalThis,'document');}
});
