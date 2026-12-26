import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash} from 'node:crypto';
import type {Map as GLMap} from 'maplibre-gl';
import {sentinelRegionalTiles,sentinelRegionalCoverage} from '../src/sentinel-regional-images.ts';
import {installRegionalSentinel,tileIntersects,tileCoordinates} from '../src/sentinel-regional.ts';
import {sentinelRegionalSourceReceipt} from '../src/sentinel-regional-source.ts';
import {regionalOverlayPrefix} from '../src/overlay-order.ts';

test('eight actual georegistered source windows and bounded exact WebP payloads',async()=>{
 assert.equal(sentinelRegionalTiles.length,8);assert.deepEqual(sentinelRegionalSourceReceipt.sourceObjects.map(x=>x[0]),sentinelRegionalTiles.map(t=>t.id));let bytes=0,valid=0,total=0;
 for(const t of sentinelRegionalTiles){
  const [w,s,e,n]=t.bounds;assert.ok(Math.abs((e-w)*1500-t.width)<1e-8);assert.ok(Math.abs((n-s)*1500-t.height)<1e-8);
  assert.ok(t.validPixels<=t.width*t.height&&t.validPixels>0);assert.ok(t.sourceTile.includes(t.id));
  const b=Buffer.from((await t.image()).split(',')[1],'base64');
  assert.equal(b.toString('ascii',0,4),'RIFF');assert.equal(b.toString('ascii',8,12),'WEBP');
  assert.equal(createHash('sha256').update(b).digest('hex'),t.sha256);assert.equal(b.length,t.bytes);
  bytes+=b.length;valid+=t.validPixels;total+=t.width*t.height;
 }
 assert.equal(sentinelRegionalCoverage.validMainlandCells,2045828);assert.equal(sentinelRegionalCoverage.mainlandCells,2047284);
 assert.equal(bytes,473288);assert.equal(valid,3623424);assert.equal(total,5989172);
 assert.deepEqual(tileCoordinates([1,2,3,4]),[[1,4],[3,4],[3,2],[1,2]]);
 assert.equal(sentinelRegionalTiles.filter(t=>tileIntersects(t,[118.70,9.71,118.77,9.78])).length,1);
});
test('lazy viewport selection and late async toggles cannot re-add hidden imagery',async()=>{
 const t=sentinelRegionalTiles[3],u=sentinelRegionalTiles[6];let bbox=[118.70,9.71,118.77,9.78],load=0;
 let pending:(s:string)=>void=()=>{};const images=[{...t,image:()=>{load++;return new Promise<string>(r=>pending=r)}},{...u,image:async()=>{load++;return 'data:image/webp;base64,x'}}];
 const sources=new Map(),layers=new Map(),events=new Map<string,()=>void>(),status:string[]=[];
 const map={getBounds:()=>({getWest:()=>bbox[0],getSouth:()=>bbox[1],getEast:()=>bbox[2],getNorth:()=>bbox[3]}),
 getSource:(id:string)=>sources.get(id),addSource:(id:string,v:unknown)=>sources.set(id,v),removeSource:(id:string)=>sources.delete(id),
 getLayer:(id:string)=>layers.get(id),addLayer:(v:{id:string})=>layers.set(v.id,v),removeLayer:(id:string)=>layers.delete(id),moveLayer:()=>{},getStyle:()=>({layers:[...layers.values()]}),
 on:(event:string,f:()=>void)=>events.set(event,f)} as unknown as GLMap;
 const set=installRegionalSentinel(map,s=>status.push(s),images);
 set(true);assert.equal(load,1);set(false);pending('data:late');await Promise.resolve();assert.equal(sources.size,0);
 set(true);pending('data:correct');await Promise.resolve();assert.ok(sources.has(regionalOverlayPrefix+t.id));
 bbox=[119.1,10.1,119.2,10.2];events.get('moveend')!();await Promise.resolve();
 assert.ok(!sources.has(regionalOverlayPrefix+t.id));assert.ok(sources.has(regionalOverlayPrefix+u.id));
 set(false);assert.equal(sources.size,0);assert.match(status.at(-1)!,/off/);
});
