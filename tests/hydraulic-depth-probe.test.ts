import test from 'node:test';
import assert from 'node:assert/strict';
import {canvasDepthCell,depthCell,type HydraulicDepthSnapshot} from '../src/hydrology/hydraulic-depth-probe.ts';
const s:HydraulicDepthSnapshot={width:3,height:2,depthM:new Float64Array([0,NaN,.05,.00002,.2,0]),bedM:new Float64Array([3,NaN,8,2,5,6]),elapsedS:120,durationS:180,complete:false,center:(col,row)=>({lng:118+col*.001,lat:10-row*.001}),source:'fixture'};
test('depth probe uses north-up row-major indexing and cell centres',()=>{
 const c=depthCell(s,2,3)!; assert.equal(c.kind,'dry');assert.equal(c.depth,0);assert.equal(c.bed,6);assert.deepEqual(c.point,{lng:118.002,lat:9.999});
 assert.equal(depthCell(s,1,3)?.depth,.05); assert.equal(depthCell(s,2,1)?.depth,.00002);
});
test('unknown is not dry, invalid numerical cells do not fabricate a reading',()=>{
 const c=depthCell(s,1,2)!;assert.equal(c.kind,'unknown');assert.equal(c.depth,undefined);assert.equal(c.bed,undefined);
 assert.equal(depthCell(s,0,1),undefined);assert.equal(depthCell(s,1.5,2),undefined);assert.equal(depthCell(s,2,4),undefined);
});
test('pointer maps rectangular image to same 1-based cells as keyboard fields',()=>{
 assert.deepEqual(canvasDepthCell(3,2,0,0),{row:1,col:1});
 assert.deepEqual(canvasDepthCell(3,2,.99,.99),{row:2,col:3});
 assert.deepEqual(canvasDepthCell(3,2,.4,.6),{row:2,col:2});
 assert.equal(canvasDepthCell(3,2,1,.5),undefined);
 assert.equal(canvasDepthCell(3,2,-.1,.5),undefined);
});
