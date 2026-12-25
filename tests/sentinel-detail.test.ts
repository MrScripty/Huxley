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
test('sample is lazily installed once, toggled off, and disclaims geographic extent',()=>{
 const sources=new Map(), layers=new Map(), visibility:string[]=[],status:string[]=[];
 const map={
  getSource:(id:string)=>sources.get(id),addSource:(id:string,value:unknown)=>sources.set(id,value),
  getLayer:(id:string)=>layers.get(id),getStyle:()=>({layers:[...layers.values()]}),
  addLayer:(value:{id:string})=>layers.set(value.id,value),moveLayer:()=>{},
  setLayoutProperty:(_id:string,_key:string,value:string)=>visibility.push(value)
 } as unknown as GLMap;
 const set=installSentinelDetail(map,msg=>status.push(msg));
 set(false);assert.equal(sources.size,0);
 set(true);set(false);set(true);
 assert.equal(sources.size,1);
 assert.deepEqual(sources.get(SENTINEL_DETAIL_ID).coordinates,sentinelDetailInfo.coordinates);
 assert.deepEqual(visibility,['visible','none','visible']);
 assert.match(status.at(-1)!,/outside has no sample/);
});
