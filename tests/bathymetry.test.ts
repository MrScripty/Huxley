import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {parseOffshoreGrid,offshoreGrid,offshoreCell,sampleOffshore,projectedOffshoreRow,offshoreExamples} from '../src/bathymetry-data.ts';
const compressed=readFileSync(new URL('../public/data/gebco-2026-offshore.bin.gz',import.meta.url));
const receipt=JSON.parse(readFileSync(new URL('../docs/gebco-offshore-receipt.json',import.meta.url),'utf8'));
const raw=gunzipSync(compressed);
const bytes=Uint8Array.from(raw).buffer;
const data=parseOffshoreGrid(bytes);
test('actual official-source derivative has exactly signed, aligned and absent cells',()=>{
 const sha=(b:Uint8Array)=>createHash('sha256').update(b).digest('hex');
 assert.equal(sha(compressed),receipt.compressedSHA256);assert.equal(sha(raw),receipt.rawSHA256);
 const counts:Record<string,number>={};let absent=0;
 for(let i=0;i<data.elevations.length;i++){
  const e=data.elevations[i],tid=data.types[i];if(e===-32767){assert.equal(tid,127);absent++;}else{assert.ok(e<=-20);counts[tid]=(counts[tid]??0)+1;}
 }
 assert.equal(absent,40967);assert.equal(data.elevations.length-absent,218233);assert.deepEqual(counts,receipt.qualifiedTIDCounts);
 const sample=sampleOffshore(data,offshoreExamples)!;assert.ok(sample);assert.equal(sample.elevation,-1536);assert.equal(sample.depth,1536);assert.equal(sample.tid,11);
 assert.ok(Math.abs(sample.sourceLng-117.79791666666667)<1e-10);
 assert.ok(Math.abs(sample.sourceLat-10.69375)<1e-10);
 assert.deepEqual(sampleOffshore(data,{lng:sample.sourceLng,lat:sample.sourceLat}),sample);
 assert.equal(sampleOffshore(data,{lng:118.7,lat:9.73}),null);
 assert.equal(sampleOffshore(data,{lng:120.5,lat:9}),null);
 assert.equal(sampleOffshore(data,{lng:119,lat:8}),null);
 assert.equal(offshoreCell(data,0,0),null);
 assert.equal(offshoreCell(data,-1,5),null);
});
test('Mercator texture rows are bounded, monotone and approximately aligned',()=>{
 const rows=Array.from({length:offshoreGrid.height},(_,r)=>projectedOffshoreRow(r));
 assert.equal(rows[0],0);assert.equal(rows.at(-1),539);
 assert.ok(rows.every((v,i)=>i===0||v>=rows[i-1]));
 assert.ok(rows.every((v,i)=>Math.abs(v-i)<=2));
});
test('corrupted zero depth or mismatched sentinel is rejected',()=>{
 const zero=bytes.slice(0);new DataView(zero).setInt16(0,0,true);
 assert.throws(()=>parseOffshoreGrid(zero),/Invalid signed/);
 const invalid=bytes.slice(0);new DataView(invalid).setUint8(offshoreGrid.width*offshoreGrid.height*2,11);
 assert.throws(()=>parseOffshoreGrid(invalid),/Invalid signed/);
 assert.throws(()=>parseOffshoreGrid(bytes.slice(0,5)),/length/);
});
