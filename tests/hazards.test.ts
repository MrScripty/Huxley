import assert from 'node:assert/strict';
import test from 'node:test';
import {connectedFlood,slopeAspect,terrainHorizon,sunlightFactor,type TerrainGrid} from '../src/hazards/terrain.ts';
import {decodeTerrarium,mercatorTile,tileCellLngLat} from '../src/hazards/dem.ts';
function grid(n:number,values:number[]):TerrainGrid{return {width:n,height:n,cellWidthM:10,cellHeightM:10,elevationM:Float64Array.from(values)};}
test('flood preserves a low basin disconnected by a ridge, and missing terrain',()=>{
 const g=grid(3,[0,9,0,0,9,0,NaN,9,0]);const r=connectedFlood(g,1,[{row:0,col:0}]);
 assert.deepEqual([...r.status],[1,0,2,1,0,2,3,0,2]);assert.equal(r.connectedAreaM2,200);assert.equal(r.unreachedCells,3);assert.equal(r.unknownCells,1);
 assert.throws(()=>connectedFlood(g,1,[]));assert.throws(()=>connectedFlood(g,1,[{row:0,col:1}]));
});
test('flood does not pass diagonally through blocking terrain',()=>{
 const r=connectedFlood(grid(2,[0,10,10,0]),1,[{row:0,col:0}]);assert.deepEqual([...r.status],[1,0,0,2]);
});
test('slope east-rising face slopes west',()=>{
 const g=grid(3,[0,10,20,0,10,20,0,10,20]);const p=slopeAspect(g,{row:1,col:1})!;
 assert.equal(p.slopeDeg,45);assert.equal(p.aspectDeg,270);assert.equal(slopeAspect(g,{row:0,col:0}),null);
});
test('terrain horizon detects eastern ridge, missing coverage and direct-beam geometry',()=>{
 const g=grid(5,Array.from({length:25},(_,i)=>i%5===3?20:0));const c={row:2,col:2};
 assert.ok(terrainHorizon(g,c,90,20)!.angleDeg>60);
 assert.equal(sunlightFactor(g,c,{azimuth:90,elevation:30},20).factor,0);
 assert.equal(sunlightFactor(g,c,{azimuth:90,elevation:-5},20).factor,0);
 assert.equal(terrainHorizon(g,c,90,200)!.coverageComplete,false);
 const flat=grid(5,Array(25).fill(0));assert.ok(Math.abs(sunlightFactor(flat,c,{azimuth:90,elevation:30},20).factor!-.5)<1e-12);
});
test('Terrarium decode and pixel coordinate are correctly oriented',()=>{
 assert.equal(decodeTerrarium(128,0,0),0);assert.equal(decodeTerrarium(128,42,128),42.5);
 const a=mercatorTile(118.75,9.74,12);const p=tileCellLngLat(a.x,a.y,a.z,a.col,a.row);
 assert.ok(Math.abs(p.lat-9.74)<0.0002);assert.ok(Math.abs(p.lng-118.75)<0.0002);
});
