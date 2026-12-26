import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {canopySample} from '../src/el-nido-canopy-data.ts';
import {canopyCell,cellAt,canopySummary} from '../src/el-nido-canopy.ts';
test('bounded actual source crop retains exact bytes and observations',()=>{
 assert.equal(createHash('sha256').update(Buffer.from(canopySample.dataBase64,'base64')).digest('hex'),canopySample.sha256);
 const sum=canopySummary();assert.equal(sum.count,16384);assert.equal(sum.positive,5291);assert.equal(sum.max,16);
 assert.equal(sum.histogram.reduce((a,b)=>a+b,0),sum.count);assert.equal(canopySample.date,'2016-12-12');assert.equal(canopySample.nodataDeclared,false);
});
test('projected coordinate lookup matches numeric row/column and refuses foreign location',()=>{
 const c=cellAt({lng:119.3913,lat:11.1795});assert(c);assert.equal(c.column,64);assert.equal(c.row,64);assert.equal(c.metres,canopyCell(64,64));
 assert.equal(cellAt({lng:118.7384,lat:9.7392}),null);assert.equal(cellAt({lng:NaN,lat:11.1795}),null);assert.equal(canopyCell(-1,0),null);assert.equal(canopyCell(0,128),null);
});
