import assert from 'node:assert/strict';
import test from 'node:test';
import {climateNormals,normalsForMonth,precipitationVolumeL} from '../src/climate/normals.ts';
test('monthly and annual public PAGASA amounts reconcile to reported rounding',()=>{
 for(const s of climateNormals){
  assert.equal(s.rainMm.length,12);assert.equal(s.rainDays.length,12);assert.equal(s.meanTempC.length,12);
  assert.ok(Math.abs(s.rainMm.reduce((a,b)=>a+b,0)-s.annualRainMm)<0.15,s.name);
  assert.equal(s.rainDays.reduce((a,b)=>a+b,0),s.annualRainDays);
 }
});
test('official stations show distinct wettest months, not one island-wide assumption',()=>{
 const peak=(a:readonly number[])=>a.indexOf(Math.max(...a));
 assert.equal(peak(climateNormals[0].rainMm),9);assert.equal(peak(climateNormals[1].rainMm),6);assert.equal(peak(climateNormals[2].rainMm),6);
 assert.equal(normalsForMonth(climateNormals[1],6).rainMm,521.5);
});
test('1 mm of precipitation over 1 m² equals one litre; invalid inputs refused',()=>{
 assert.equal(precipitationVolumeL(1,1),1);assert.equal(precipitationVolumeL(521.5,100),52150);
 assert.throws(()=>precipitationVolumeL(-1,100));assert.throws(()=>precipitationVolumeL(1,Infinity));assert.throws(()=>normalsForMonth(climateNormals[0],12));
});
