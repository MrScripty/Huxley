import assert from 'node:assert/strict';
import test from 'node:test';
import {agriculturePlanningSource,agriculturalPlanningAreas,agriculturalPlanningRows,agriculturalPlanningTotal,agriculturalPlanningNotice,formatPlanningHectares} from '../src/agricultural-planning.ts';
import {readFileSync} from 'node:fs';
test('published 2022 planning hectares remain municipality-specific, not corridor or province totals',()=>{
 const receipt=JSON.parse(readFileSync(new URL('../docs/bswm-agricultural-planning-receipt.json',import.meta.url),'utf8'));
 assert.deepEqual(agriculturalPlanningAreas,['Aborlan','Narra']);
 assert.equal(agriculturePlanningSource.seriesYear,2022);
 assert.equal(agriculturePlanningSource.reviewed,'2026-12-26');
 assert.deepEqual(agriculturePlanningSource.urls,receipt.urls);
 assert.match(agriculturePlanningSource.scope,/non-authoritative/);
 assert.deepEqual(agriculturalPlanningTotal,{Aborlan:23802.14,Narra:29824.04});
 for(const area of agriculturalPlanningAreas){
  assert.deepEqual(agriculturalPlanningRows.map(row=>row.hectares[area]),receipt.values[area]);
  const total=agriculturalPlanningRows.reduce((sum,row)=>sum+(row.hectares[area]??0),0);
  assert.equal(Number(total.toFixed(2)),agriculturalPlanningTotal[area]);
 }
});
test('unquantified classes are not zero, and published zeros do not claim absence',()=>{
 for(const row of agriculturalPlanningRows.filter(x=>['forest','built','other'].includes(x.key)))assert.deepEqual(row.hectares,{Aborlan:null,Narra:null});
 for(const row of agriculturalPlanningRows.filter(x=>['fundedIrrigable','highland','fragile'].includes(x.key)))assert.deepEqual(row.hectares,{Aborlan:0,Narra:0});
 assert.equal(formatPlanningHectares(null),'Not quantified');
 assert.equal(formatPlanningHectares(0),'0.00');
 assert.equal(formatPlanningHectares(14112.66),'14,112.66');
 assert.match(agriculturalPlanningNotice,/not measured current irrigation/);
 assert.match(agriculturalPlanningNotice,/not total municipal land area/);
 assert.match(agriculturalPlanningNotice,/not proof of absence/);
});
