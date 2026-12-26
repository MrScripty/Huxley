import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {regionalBiodiversity,biodiversitySources,biodiversityNotice,birdObservationSnapshot,birdObservationYears,birdObservationNotice} from '../src/biodiversity.ts';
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

test('bird monitoring archive is attributed, dated, scoped and aggregate-only',()=>{
 assert.equal(birdObservationSnapshot.retrieved,'2026-12-26');
 assert.equal(birdObservationSnapshot.doi,'https://doi.org/10.15468/aomfnb');
 assert.equal(birdObservationSnapshot.license,'CC BY 4.0');
 assert.equal(birdObservationSnapshot.unit,'bird occurrence records');
 assert.match(birdObservationSnapshot.scope,/publisher-supplied/);
 assert.match(birdObservationSnapshot.scope,/not boundary-filtered/);
 const params=new URL(birdObservationSnapshot.query).searchParams;
 assert.equal(params.get('limit'),'0');
 assert.equal(params.get('country'),'PH');
 assert.equal(params.get('stateProvince'),'Palawan');
 assert.equal(params.get('license'),'CC_BY_4_0');
 assert.equal(params.get('year'),'2020,2026');
 assert.equal(params.get('occurrenceStatus'),'PRESENT');
 assert.equal(params.get('datasetKey'),'4fa7b334-ce0d-4e88-aaae-2e0c138d049e');
 assert.deepEqual(params.getAll('facet'),['year','basisOfRecord','classKey']);
 assert.deepEqual(birdObservationYears.map(x=>[x.year,x.records]),[[2020,5701],[2021,3049],[2022,5649],[2023,12434],[2024,15561],[2025,17607],[2026,null]]);
 assert.equal(birdObservationYears.reduce((sum,row)=>sum+(row.records??0),0),60001);
 assert.equal(birdObservationSnapshot.total,60001);
 assert.match(birdObservationNotice,/not unique birds/);
 assert.match(birdObservationNotice,/does not mean zero sightings/);
});
test('rendered annual counts are a direct transformation of the aggregate-only source receipt',()=>{
 const receipt=JSON.parse(readFileSync(new URL('../docs/ebird-palawan-aggregate-receipt.json',import.meta.url),'utf8'));
 assert.equal(receipt.query,birdObservationSnapshot.query);
 assert.equal(receipt.retrieved,birdObservationSnapshot.retrieved);
 assert.equal(receipt.license,birdObservationSnapshot.licenseUrl);
 assert.equal(receipt.response.count,birdObservationSnapshot.total);
 assert.deepEqual(receipt.response.results,[]);
 const facets=new Map(receipt.response.facets.map(x=>[x.field,x.counts]));
 assert.deepEqual(facets.get('BASIS_OF_RECORD'),[{name:'HUMAN_OBSERVATION',count:60001}]);
 assert.deepEqual(facets.get('CLASS_KEY'),[{name:'212',count:60001}]);
 const years=new Map((facets.get('YEAR') as {name:string;count:number}[]).map(x=>[Number(x.name),x.count]));
 assert.deepEqual(birdObservationYears.map(x=>[x.year,x.records]),birdObservationYears.map(x=>[x.year,years.get(x.year)??null]));
});
