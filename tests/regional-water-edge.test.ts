import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {regionalWaterEdgeTiles,applyRegionalWaterEdgeAlpha,verifyRegionalWaterEdgeMask} from '../src/regional-water-edge.ts';
import {sentinelRegionalTiles} from '../src/sentinel-regional-images.ts';
test('exact offshore-only alpha multiplier assets and raw source remain separate',()=>{
 const receipt=JSON.parse(readFileSync(new URL('../docs/regional-water-edge-receipt.json',import.meta.url),'utf8'));
 let changed=0,bytes=0;
 for(const [i,t] of regionalWaterEdgeTiles.entries()){
  assert.equal(t.id,sentinelRegionalTiles[i].id);
  assert.equal(t.width,sentinelRegionalTiles[i].width);assert.equal(t.height,sentinelRegionalTiles[i].height);
  assert.equal(t.maskSHA256,receipt.rows[i].maskSHA256);
  if(!t.changed)continue;
  const raw=readFileSync(new URL('../public/data/regional-water-edge/'+t.id+'.bin.gz',import.meta.url));
  assert.equal(raw.length,t.gzipBytes);bytes+=raw.length;
  const mask=gunzipSync(raw);assert.equal(mask.length,t.width*t.height);
  assert.equal(createHash('sha256').update(mask).digest('hex'),t.maskSHA256);
  const altered=mask.reduce((n,a)=>n+(a!==255?1:0),0);assert.equal(altered,t.changed);changed+=altered;
 }
 assert.equal(changed,100876);assert.equal(bytes,23485);
 assert.equal(receipt.totals.originalValid,3623424);assert.equal(receipt.totals.cutoffSamples,6185);assert.equal(receipt.totals.cutoffAlphaSum,415240);
});
test('alpha change never modifies the original RGB or valid noneligible and unknown pixels',()=>{
 const rgba=new Uint8ClampedArray([19,120,31,255,0,1,2,0,128,50,120,255,20,20,20,128]);
 applyRegionalWaterEdgeAlpha(rgba,new Uint8Array([255,12,64,255]));
 assert.deepEqual([...rgba],[19,120,31,255,0,1,2,0,128,50,120,64,20,20,20,128]);
 assert.throws(()=>applyRegionalWaterEdgeAlpha(rgba,new Uint8Array([255])));
});

test('runtime integrity rejects same-length tampered alpha mask',async()=>{
 const meta=regionalWaterEdgeTiles.find(t=>t.id==='N09E118')!;
 const mask=gunzipSync(readFileSync(new URL('../public/data/regional-water-edge/'+meta.id+'.bin.gz',import.meta.url)));
 await verifyRegionalWaterEdgeMask(mask,meta);
 const corrupted=new Uint8Array(mask);corrupted[0]=corrupted[0]===255?0:255;
 await assert.rejects(()=>verifyRegionalWaterEdgeMask(corrupted,meta),/integrity failed/);
});
