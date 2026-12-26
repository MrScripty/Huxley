import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {southTiles} from '../src/sentinel-south-data.ts';
import {northTiles} from '../src/sentinel-north-data.ts';
import {corridorTiles} from '../src/sentinel-corridor-data.ts';
import {visibleCorridorTiles} from '../src/sentinel-corridor.ts';
const read=(p:string)=>JSON.parse(readFileSync(new URL('../docs/'+p,import.meta.url),'utf8'));
const full=read('sentinel-full-mainland-receipt.json'),south=read('sentinel-south-receipt.json'),north=read('sentinel-north-receipt.json');
test('full simplified mainland native denominator reconciles independently across all eight degree grids',()=>{
 assert.equal(full.totalBlocks,216);assert.equal(full.totalCompressedBytes,10797962);
 assert.equal(full.totalMainlandPixels,131023891);assert.equal(full.validMainlandPixels,130930459);assert.equal(full.unknownMainlandPixels,93432);
 assert.equal(Object.values(full.independentFullDegreeDenominator).reduce((s,v)=>Number(s)+Number(v),0),full.totalMainlandPixels);
 for(const [id,n] of Object.entries(full.independentFullDegreeDenominator))assert.equal(full.degreeCounts[id].mainlandPixels,n);
 assert.equal(south.totals.mainlandPixels+north.totals.mainlandPixels+full.corridorExistingAlphaCounts.mainlandPixels,full.totalMainlandPixels);
 assert.equal(south.totals.validMainlandPixels+north.totals.validMainlandPixels+full.corridorExistingAlphaCounts.validMainlandPixels,full.validMainlandPixels);
 assert.equal(south.totalHttp206PayloadBytes,300109639);assert.equal(south.totalHttp206Responses,102);
 assert.ok(south.httpRangeReceipt.every((o:{payloadBytes:number;uniqueBytes:number;objectBytes:number})=>o.payloadBytes===o.uniqueBytes&&o.uniqueBytes<o.objectBytes));
});
test('actual southern source image identity and exact native clipped bounds',()=>{
 assert.equal(southTiles.length,102);
 for(const t of southTiles){
  const b=readFileSync(new URL('../public/data/sentinel-south/'+t.id+'.webp',import.meta.url));
  assert.equal(b.length,t.bytes);assert.equal(createHash('sha256').update(b).digest('hex'),t.imageSHA256);
  const lat=Number(t.sourceTile.slice(1,3)),lng=Number(t.sourceTile.slice(4)),x=t.col*1024,y=t.row*1024;
  assert.equal(t.width,Math.min(1024,12000-x));assert.equal(t.height,Math.min(1024,12000-y));
  assert.deepEqual(t.bounds,[lng+x/12000,lat+1-(y+t.height)/12000,lng+(x+t.width)/12000,lat+1-y/12000]);
 }
});
test('degree-bucket index across all blocks equals complete brute force; unrelated areas and overview remain empty',()=>{
 const all=[...corridorTiles,...northTiles,...southTiles];
 const probes=[...southTiles.map(t=>t.bounds),[117.99,8.99,118.01,9.01],[117,8,120,12],[116,7,116.9,8], [120.5,10,120.7,10.2]];
 for(const rect of probes){const view=rect as readonly [number,number,number,number];const brute=all.filter(t=>{const [w,s,e,n]=t.bounds;return w<=view[2]&&e>=view[0]&&s<=view[3]&&n>=view[1];}).map(t=>t.id).sort();assert.deepEqual(visibleCorridorTiles(view,14).map(t=>t.id).sort(),brute);}
 for(const [lng,lat,id] of [[117.385,8.615,'N08E117-r4c4'],[117.88,8.96,'N08E117-r0c10'],[118.26,9.50,'N09E118-r5c3']] as const)assert.ok(visibleCorridorTiles([lng,lat,lng,lat],14).some(t=>t.id===id));
 assert.deepEqual(visibleCorridorTiles([117,8,120,12],11),[]);
});
