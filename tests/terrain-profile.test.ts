import assert from 'node:assert/strict';
import test from 'node:test';
import {samplePath,assumedTravelMinutes,distanceM} from '../src/terrain-profile.ts';
test('metric profile along bent path includes ascent, descent and travel assumption',()=>{
 const path=[{lng:0,lat:0},{lng:.009,lat:0},{lng:.009,lat:.009}];
 const result=samplePath(path,p=>p.lng*10000-p.lat*10000,150);
 assert.ok(Math.abs(result.distanceM-2001.5)<2);assert.equal(result.coverage,1);
 assert.ok(result.ascentM!>80&&result.descentM!>80);
 assert.ok(Math.abs(assumedTravelMinutes(result.distanceM,4)-30)<.1);
});
test('unknown sample invalidates ascent and grade instead of filling gaps',()=>{
 const result=samplePath([{lng:0,lat:0},{lng:.009,lat:0}],p=>p.lng>.004?12:null);
 assert.equal(result.complete,false);assert.equal(result.ascentM,null);assert.equal(result.maxSlopePercent,null);assert.ok(result.coverage>0&&result.coverage<1);
});
test('long path capped and invalid limits rejected',()=>{
 assert.equal(samplePath([{lng:118,lat:8},{lng:119,lat:11}],()=>0,150,64).samples.length,64);
 assert.throws(()=>distanceM({lng:NaN,lat:0},{lng:0,lat:0}));assert.throws(()=>assumedTravelMinutes(10,0));
});
