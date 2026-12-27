import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {regionalWaterEdgeTiles,replaceRegionalWebpAlpha,requireRegionalWaterEdgeDigest} from '../src/regional-water-edge.ts';
import {sentinelRegionalTiles} from '../src/sentinel-regional-images.ts';
const receipt=JSON.parse(readFileSync(new URL('../docs/regional-water-edge-receipt.json',import.meta.url),'utf8'));
const digest=(b:Uint8Array)=>createHash('sha256').update(b).digest('hex');
const file=(id:string,ext:string)=>readFileSync(new URL('../public/data/regional-water-edge/'+id+ext,import.meta.url));
test('exact source identity, mask qualification and color-preserving encoded alpha display',async()=>{
 let changed=0,maskBytes=0,alphaBytes=0,displayBytes=0;
 for(const t of regionalWaterEdgeTiles){
  const source=sentinelRegionalTiles.find(s=>s.id===t.id)!;
  const row=receipt.rows.find((r:{id:string})=>r.id===t.id);
  assert.equal(t.width,source.width);assert.equal(t.height,source.height);
  const raw=file(t.id,'.bin.gz');maskBytes+=raw.length;
  const mask=gunzipSync(raw);assert.equal(mask.length,t.width*t.height);assert.equal(digest(mask),row.maskSHA256);
  const altered=mask.reduce((n,a)=>n+(a!==255?1:0),0);assert.equal(altered,row.changed);changed+=altered;
  const alpha=file(t.id,'.alpha');alphaBytes+=alpha.length;assert.equal(alpha.length,t.alphaBytes);await requireRegionalWaterEdgeDigest(alpha,t.alphaSHA256);
  const original=Buffer.from((await source.image()).split(',')[1],'base64');assert.equal(original.length,t.originalBytes);await requireRegionalWaterEdgeDigest(original,source.sha256);
  const display=replaceRegionalWebpAlpha(original,alpha,t.width,t.height);displayBytes+=display.length;assert.equal(display.length,t.displayBytes);await requireRegionalWaterEdgeDigest(display,t.displaySHA256);
 }
 assert.equal(changed,100876);assert.equal(maskBytes,23485);assert.equal(alphaBytes,11804);assert.equal(displayBytes,483076);
 assert.equal(receipt.totals.originalValid,3623424);assert.equal(receipt.totals.cutoffSamples,6185);assert.equal(receipt.totals.cutoffAlphaSum,415240);
});
test('runtime integrity rejects same-size damaged alpha and malformed RIFF',async()=>{
 const t=regionalWaterEdgeTiles.find(s=>s.id==='N09E118')!,source=sentinelRegionalTiles.find(s=>s.id===t.id)!;
 const alpha=file(t.id,'.alpha');const corrupted=new Uint8Array(alpha);corrupted[0]^=255;
 await assert.rejects(()=>requireRegionalWaterEdgeDigest(corrupted,t.alphaSHA256),/integrity failed/);
 const raw=Buffer.from((await source.image()).split(',')[1],'base64');
 assert.throws(()=>replaceRegionalWebpAlpha(raw.subarray(0,-1),alpha,t.width,t.height),/RIFF/);
 assert.throws(()=>replaceRegionalWebpAlpha(raw,alpha,t.width+1,t.height),/dimensions/);
 const duplicate=Buffer.concat([raw,raw.subarray(30,30+8+(raw.readUInt32LE(34)+1&~1))]);duplicate.writeUInt32LE(duplicate.length-8,4);
 assert.throws(()=>replaceRegionalWebpAlpha(duplicate,alpha,t.width,t.height),/chunks/);
});
