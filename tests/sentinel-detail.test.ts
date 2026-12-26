import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {sentinelDetailInfo, installSentinelDetail,SENTINEL_DETAIL_ID} from '../src/sentinel-detail.ts';
import {sentinelDetailImage} from '../src/sentinel-detail-image.ts';
import type {Map as GLMap} from 'maplibre-gl';

test('source geometry covers the exact 720px PPC window; asset is bounded and pinned',()=>{
 const {coordinates,width,height,sourcePixelDegrees,imageSHA256,validPixels}=sentinelDetailInfo;
 assert.equal(width*height,validPixels);
 assert.ok(Math.abs((coordinates[1][0]-coordinates[0][0])-width*sourcePixelDegrees)<1e-12);
 assert.ok(Math.abs((coordinates[0][1]-coordinates[3][1])-height*sourcePixelDegrees)<1e-12);
 const bytes=Buffer.from(sentinelDetailImage.split(',')[1],'base64');
 assert.equal(bytes.toString('ascii',0,4),'RIFF');
 assert.equal(bytes.toString('ascii',8,12),'WEBP');
 assert.ok(bytes.length<100_000);
 assert.equal(createHash('sha256').update(bytes).digest('hex'),imageSHA256);
});
test('detail enters only at supported viewport/zoom, and detaches when moving or disabled',()=>{
 const sources=new Map(), layers=new Map(),status:string[]=[];
 const events=new Map<string,()=>void>();let zoom=8,west=118.70;
 const map={
  getZoom:()=>zoom,getBounds:()=>({getWest:()=>west,getEast:()=>west+.04,getNorth:()=>9.77,getSouth:()=>9.73}),on:(id:string,callback:()=>void)=>events.set(id,callback),
  getSource:(id:string)=>sources.get(id),addSource:(id:string,value:unknown)=>sources.set(id,value),removeSource:(id:string)=>sources.delete(id),
  getLayer:(id:string)=>layers.get(id),getStyle:()=>({layers:[...layers.values()]}),removeLayer:(id:string)=>layers.delete(id),
  addLayer:(value:{id:string})=>layers.set(value.id,value),moveLayer:()=>{}
 } as unknown as GLMap;
 const set=installSentinelDetail(map,msg=>status.push(msg));
 set(true);assert.equal(sources.size,0);
 zoom=14;events.get('moveend')!();assert.equal(sources.size,1);
 assert.deepEqual(sources.get(SENTINEL_DETAIL_ID).coordinates,sentinelDetailInfo.coordinates);
 west=119;events.get('moveend')!();assert.equal(sources.size,0);
 west=118.71;events.get('moveend')!();assert.equal(sources.size,1);
 set(false);assert.equal(sources.size,0);assert.equal(layers.size,0);
 set(true);assert.equal(sources.size,1);
 assert.match(status.at(-1)!,/outside has no sample/);
});
