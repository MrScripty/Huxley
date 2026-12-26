import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {southTiles} from '../src/sentinel-south-data.ts';
import {northTiles} from '../src/sentinel-north-data.ts';
import {corridorTiles} from '../src/sentinel-corridor-data.ts';
import {visibleCorridorTiles} from '../src/sentinel-corridor.ts';
const receipt=JSON.parse(readFileSync(new URL('../docs/sentinel-north-receipt.json',import.meta.url),'utf8'));
test('actual native source assets, known missing mainland centers and range budget',()=>{
 assert.equal(northTiles.length,93);
 assert.equal(receipt.totals.mainlandPixels,51376224);assert.equal(receipt.totals.validMainlandPixels,51376108);
 assert.equal(receipt.totals.mainlandPixels-receipt.totals.validMainlandPixels,116);
 assert.equal(northTiles.reduce((s,t)=>s+t.bytes,0),4262344);
 assert.equal(northTiles.reduce((s,t)=>s+t.validPixels,0),88088206);
 assert.equal(receipt.totalHttp206PayloadBytes,338076282);assert.equal(receipt.totalHttp206Responses,53);
 assert.ok(receipt.totalHttp206PayloadBytes<receipt.dataAcquisitionCapBytes);
 assert.ok(receipt.httpRangeReceipt.every((o:{payloadBytes:number;uniqueBytes:number;objectBytes:number})=>o.payloadBytes===o.uniqueBytes&&o.uniqueBytes<o.objectBytes));
 const seen=new Set<string>();
 for(const t of northTiles){
  const b=readFileSync(new URL('../public/data/sentinel-north/'+t.id+'.webp',import.meta.url));
  assert.equal(b.length,t.bytes);assert.equal(createHash('sha256').update(b).digest('hex'),t.imageSHA256);
  assert.ok(!seen.has(t.id));seen.add(t.id);
  assert.ok(!corridorTiles.some(c=>c.id===String(t.id)));
  const lat=Number(t.sourceTile.slice(1,3)),lng=Number(t.sourceTile.slice(4));
  const x=t.col*1024,y=t.row*1024;
  assert.equal(t.width,Math.min(1024,12000-x));assert.equal(t.height,Math.min(1024,12000-y));
  assert.deepEqual(t.bounds,[lng+x/12000,lat+1-(y+t.height)/12000,lng+(x+t.width)/12000,lat+1-y/12000]);
 }
});
test('indexed viewport selection equals brute force across source edges and source tile corners',()=>{
 const all=[...corridorTiles,...northTiles,...southTiles];
 // Probe centers and surrounding clipped edge dimensions. Any touching extent is eligible.
 const probes=[...northTiles.map(t=>t.bounds),[118.99,10.0,119.01,10.15],[119.30,10.99,119.42,11.01],[118.99,10.99,119.01,11.01],[117,9,120,12],[115,5,116,6]];
 for(const rect of probes){const view=rect as readonly [number,number,number,number];const brute=all.filter(t=>{const [w,s,e,n]=t.bounds;return w<=view[2]&&e>=view[0]&&s<=view[3]&&n>=view[1];}).map(t=>t.id).sort();assert.deepEqual(visibleCorridorTiles(view,14).map(t=>t.id).sort(),brute);}
 assert.deepEqual(visibleCorridorTiles([118,10,120,12],11),[]);
 for(const [lng,lat,id] of [[118.96,10.08,'N10E118-r10c11'],[119.385,10.70,'N10E119-r3c4'],[119.50,11.34,'N11E119-r7c5']] as const)assert.ok(visibleCorridorTiles([lng,lat,lng,lat],14).some(t=>t.id===id));
});
