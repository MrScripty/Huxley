import assert from 'node:assert/strict';import test from 'node:test';
import {floodTileCorners,floodRaster,seedPixelCenter,FLOOD_PALETTE} from '../src/hazards/raster.ts';
import {tileCellLngLat} from '../src/hazards/dem.ts';
import {connectedFlood} from '../src/hazards/terrain.ts';
test('actual Palawan tile bounds use pixel edges, adjacency seamless and north-up',()=>{
 const c=floodTileCorners(3400,1933,12),adj=floodTileCorners(3401,1933,12),south=floodTileCorners(3400,1934,12);
 assert.deepEqual(c[1],adj[0]);assert.deepEqual(c[2],adj[3]);assert.deepEqual(c[3],south[0]);assert.deepEqual(c[2],south[1]);
 assert.ok(c[0][0]<c[1][0]&&c[0][1]>c[3][1]);
 const p=seedPixelCenter(3400,1933,12,{row:15,col:63}),q=tileCellLngLat(3400,1933,12,63,15);
 assert.deepEqual(p,[q.lng,q.lat]);assert.ok(p[0]>c[0][0]&&p[0]<c[1][0]&&p[1]<c[0][1]&&p[1]>c[3][1]);
});
test('synthetic connected/unreached/unknown and above-level pixels retain row order and transparency',()=>{
 const g={width:3,height:2,cellWidthM:10,cellHeightM:10,elevationM:Float64Array.from([0,6,0,0,NaN,0])};const r=connectedFlood(g,5,[{row:0,col:0}]);assert.deepEqual([...r.status],[1,0,2,1,3,2]);
 const pixels=floodRaster(r.status,3,2);
 for(let i=0;i<r.status.length;i++)assert.deepEqual([...pixels.slice(i*4,i*4+4)],FLOOD_PALETTE[r.status[i]]);
 assert.equal(pixels[7],0);assert.notEqual(pixels[19],0);
});
test('invalid tile and malformed raster are refused',()=>{
 assert.throws(()=>floodTileCorners(4096,1,12));assert.throws(()=>floodRaster(Uint8Array.of(4),1,1));assert.throws(()=>seedPixelCenter(0,0,12,{row:256,col:0}));
});
