import assert from 'node:assert/strict';import test from 'node:test';import {readFileSync} from 'node:fs';
import {decodeTerrainPixel,mercatorTile,tileCellLngLat} from '../src/hazards/dem.ts';
import {slopeAspect} from '../src/hazards/terrain.ts';
type Receipt={tile:{z:number;x:number;y:number};requestCoordinate:{lat:number;lng:number};sha256:string;dims:number[];samples:{col:number;row:number;rgba:[number,number,number,number];elevationM:number}[];expected:{sampleCol:number;sampleRow:number;sampleCenterLat:number;sampleCenterLng:number;nominalCenterSpacingM:number;slopeDeg:number;downhillAspectDeg:number}};
const receipt:Receipt=JSON.parse(readFileSync(new URL('./fixtures/palawan-dem-receipt.json',import.meta.url),'utf8'));
test('actual captured Palawan tile: request maps to independently computed exact pixel',()=>{
 const {tile:t,requestCoordinate:p,expected:e}=receipt;
 assert.deepEqual(mercatorTile(p.lng,p.lat,t.z),{...t,col:e.sampleCol,row:e.sampleRow});
 const q=tileCellLngLat(t.x,t.y,t.z,e.sampleCol,e.sampleRow);
 assert.ok(Math.abs(q.lat-e.sampleCenterLat)<1e-10);assert.ok(Math.abs(q.lng-e.sampleCenterLng)<1e-10);
 assert.match(receipt.sha256,/^[0-9a-f]{64}$/);assert.deepEqual(receipt.dims,[256,256]);
});
test('captured RGB elevation and slope/aspect are reproduced offline',()=>{
 const {samples,expected:e}=receipt;assert.equal(samples.length,9);
 const decoded=samples.map(pixel=>{const v=decodeTerrainPixel(...pixel.rgba);assert.equal(v,pixel.elevationM);return v;});
 assert.equal(decoded[4],129);
 const a=slopeAspect({width:3,height:3,cellWidthM:e.nominalCenterSpacingM,cellHeightM:e.nominalCenterSpacingM,elevationM:Float64Array.from(decoded)},{col:1,row:1})!;
 assert.ok(Math.abs(a.slopeDeg-e.slopeDeg)<1e-9);assert.ok(Math.abs(a.aspectDeg!-e.downhillAspectDeg)<1e-9);
});
test('synthetic missing alpha stays unknown, valid zero remains numeric zero',()=>{
 assert.equal(decodeTerrainPixel(128,0,0,255),0);
 assert.ok(Number.isNaN(decodeTerrainPixel(128,0,0,0)));
 assert.ok(Number.isNaN(decodeTerrainPixel(128,129,0,128)));
});
