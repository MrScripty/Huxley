import assert from 'node:assert/strict';import test from 'node:test';
import {connectedFlood} from '../src/hazards/terrain.ts';
import {assembleMosaic} from '../src/hydrology/mosaic.ts';
import {validateCoastalSeed,coastalSummary} from '../src/hydrology/coastal-scenario.ts';
import type {DemTile} from '../src/hazards/dem.ts';
function tile(x:number,y:number):DemTile{return {x,y,z:12,centerCell:{row:128,col:128},source:'synthetic',retrievedAt:'fixture',grid:{width:256,height:256,cellWidthM:10,cellHeightM:10,elevationM:new Float64Array(65536).fill(100)}};}
test('static connectivity crosses a shared tile seam at exact cell edges but not unknown cells',()=>{
 const tiles=Array.from({length:9},(_,i)=>tile(10+i%3,20+Math.floor(i/3)));
 // Corridor crosses west-center seam, then passes through a one-cell known ridge barrier to a low pixel unreachable by any other path.
 const west=tiles[3].grid.elevationM,center=tiles[4].grid.elevationM;
 west[128*256+255]=0;center[128*256]=0;center[128*256+1]=NaN;center[128*256+2]=0;
 const m=assembleMosaic(tiles,tiles[4]),seed={row:384,col:255};
 validateCoastalSeed(m.grid,seed,true,5);
 const r=connectedFlood(m.grid,5,[seed]);assert.equal(r.connectedCells,2);assert.equal(r.connectedAreaM2,200);assert.equal(r.unknownCells,1);assert.equal(r.unreachedCells,1);
 assert.deepEqual([...r.status.slice(384*768+255,384*768+259)],[1,1,3,2]);
 assert.ok(coastalSummary(r).includes('including existing water'));
});
test('missing neighbor stays unknown and cannot create a fictitious route',()=>{
 const t=Array.from({length:9},(_,i)=>tile(10+i%3,20+Math.floor(i/3)));t[4].grid.elevationM[0]=0;
 const m=assembleMosaic([null,...t.slice(1)],t[4]);const r=connectedFlood(m.grid,5,[{row:256,col:256}]);assert.equal(r.connectedCells,1);assert.equal(r.unknownCells,65536);
});
test('coastal screen requires explicit confirmation and valid reference water level',()=>{
 const t=tile(11,21);t.grid.elevationM[0]=0;
 assert.throws(()=>validateCoastalSeed(t.grid,{row:0,col:0},false,5));
 assert.throws(()=>validateCoastalSeed(t.grid,{row:0,col:0},true,60));
 assert.throws(()=>validateCoastalSeed(t.grid,{row:0,col:0},true,-1));
 assert.throws(()=>validateCoastalSeed(t.grid,{row:0,col:256},true,5));
 validateCoastalSeed(t.grid,{row:0,col:0},true,0);
});
