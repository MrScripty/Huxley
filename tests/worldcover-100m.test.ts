import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {worldCoverTiles} from '../src/worldcover-100m-data.ts';
import {installWorldCover,WORLDCOVER_ID,worldCoverInfo} from '../src/worldcover.ts';
test('offline original-source categorical tile receipts preserve resolution, counts and bounds',async()=>{
 const totals:Record<string,number>={};let bytes=0;
 for(const t of worldCoverTiles){
   const raw=Buffer.from((await t.image()).split(',')[1], 'base64');
   assert.equal(raw.length,t.bytes);assert.equal(createHash('sha256').update(raw).digest('hex'),t.pngSha256);
   assert.equal(raw.readUInt32BE(16),1670);assert.equal(raw.readUInt32BE(20),1977);assert.equal(raw[25],3); // indexed colors
   assert.equal(Object.values(t.classCounts).reduce((a,b)=>a+b,0),t.width*t.height);
   for(const [k,v] of Object.entries(t.classCounts))totals[k]=(totals[k]??0)+v;
   bytes+=raw.length;
 }
 assert.equal(bytes,179294);assert.equal(totals['0'],7638177);assert.equal(totals['10'],1143041);assert.equal(totals['95'],54056);
 assert.equal(Object.values(totals).reduce((a,b)=>a+b,0),3340*3954);
 assert.deepEqual(worldCoverTiles[0].coordinates[1],worldCoverTiles[1].coordinates[0]);
 assert.deepEqual(worldCoverTiles[0].coordinates[3],worldCoverTiles[2].coordinates[0]);
 assert.match(worldCoverInfo.detail,/native 10 m.*100 m Web Mercator.*not all outlying islands/i);
});
test('viewport loads only relevant tile, rapidly disabling does not leak layers and absent tiles detach',async()=>{
 const src=new Map(),layers=new Map(),events=new Map();let bounds=[119,10,119.01,10.01];
 const map:any={getBounds:()=>({getWest:()=>bounds[0],getSouth:()=>bounds[1],getEast:()=>bounds[2],getNorth:()=>bounds[3]}),getSource:(id:string)=>src.get(id),getLayer:(id:string)=>layers.get(id),addSource:(id:string,s:unknown)=>src.set(id,s),addLayer:(l:{id:string})=>layers.set(l.id,l),removeLayer:(id:string)=>layers.delete(id),removeSource:(id:string)=>src.delete(id),getStyle:()=>({layers:Array.from(layers.values())}),moveLayer(){},on:(k:string,f:Function)=>events.set(k,f)};
 const set=installWorldCover(map);set(true);set(false);await new Promise(r=>setTimeout(r,50));assert.equal(src.size,0);
 set(true);await new Promise(r=>setTimeout(r,50));assert.deepEqual(Array.from(src.keys()),[WORLDCOVER_ID+'-0-1']);
 bounds=[117,8.5,117.01,8.51];events.get('moveend')!();await new Promise(r=>setTimeout(r,50));assert.deepEqual(Array.from(src.keys()),[WORLDCOVER_ID+'-1-0']);
 set(false);assert.equal(src.size,0);assert.equal(layers.size,0);
});
