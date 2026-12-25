import assert from 'node:assert/strict';
import test from 'node:test';
import {regionalBiodiversity,biodiversitySources,biodiversityNotice} from '../src/biodiversity.ts';
test('wildlife records have an explicit scope, observation period, source and no geolocation',()=>{
 for(const row of regionalBiodiversity){
  assert.ok(Number.isInteger(row.value)&&row.value>=0);
  if(row.unit==='percent')assert.ok(row.value<=100);
  assert.ok(row.period&&row.scope&&row.note&&Object.hasOwn(biodiversitySources,row.source));
  assert.ok(!('lat' in row)&&!('lng' in row)&&!('coordinates' in row));
 }
 assert.equal(new Set(regionalBiodiversity.map(x=>x.label)).size,regionalBiodiversity.length);
 assert.match(biodiversityNotice,/not parcel-level/);
});
test('PCSD historical taxon counts and marine inventory reproduce cited records',()=>{
 assert.deepEqual(regionalBiodiversity.filter(x=>x.source==='pcsd2020').map(x=>x.value),[76,326,72,27,170]);
 assert.equal(regionalBiodiversity.find(x=>x.label==='Marine fishes')?.value,1056);
});
