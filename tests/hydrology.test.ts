import assert from 'node:assert/strict';
import test from 'node:test';
import {contributingArea,flowDirections,runoffVolumeM3} from '../src/hydrology/catchment.ts';
import {assembleMosaic} from '../src/hydrology/mosaic.ts';
import type {TerrainGrid} from '../src/hazards/terrain.ts';
import type {DemTile} from '../src/hazards/dem.ts';
const grid=(w:number,h:number,v:number[]):TerrainGrid=>({width:w,height:h,cellWidthM:10,cellHeightM:10,elevationM:Float64Array.from(v)});
test('contributing cells trace down monotone slopes with correct area',()=>{
 const g=grid(3,3,[9,8,9,5,4,5,3,0,3]);const r=contributingArea(g,{row:2,col:1});
 assert.equal(r.cells,9);assert.equal(r.areaM2,900);assert.equal(r.boundaryCells,8);
});
test('flat pits terminate and unknowns remain unresolved',()=>{
 const g=grid(3,3,[1,1,1,1,1,NaN,1,1,0]);const r=contributingArea(g,{row:2,col:2});
 assert.equal(r.cells,3);assert.equal(r.unknownAdjacent,true);assert.equal(flowDirections(g)[0],-1);assert.equal(flowDirections(g)[5],-2);
});
test('runoff sensitivity is volume not discharge and rejects invalid fraction',()=>{
 assert.equal(runoffVolumeM3(1000,100,.3),30);assert.throws(()=>runoffVolumeM3(1000,100,1.1));
 assert.equal(runoffVolumeM3(1000,100,0),0);
});
function tile(x:number,y:number):DemTile{return {x,y,z:12,centerCell:{row:12,col:8},source:x+','+y,retrievedAt:'fixture',grid:{width:256,height:256,cellWidthM:10,cellHeightM:10,elevationM:new Float64Array(65536).fill(y*100+x)}};}
test('mosaic keeps tile pixels contiguous and missing tiles unknown',()=>{
 const t=Array.from({length:9},(_,i)=>tile(10+i%3,20+Math.floor(i/3)));const m=assembleMosaic([null,...t.slice(1)],t[4]);
 assert.equal(m.grid.width,768);assert.deepEqual(m.outlet,{row:268,col:264});assert.equal(m.grid.elevationM[256],2011);assert.equal(m.grid.elevationM[256*768+256],2111);assert.ok(Number.isNaN(m.grid.elevationM[0]));assert.deepEqual(m.missing,['12/10/20']);
 assert.throws(()=>assembleMosaic([t[1],...t.slice(1)],t[4]));
});
