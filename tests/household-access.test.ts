import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {householdAccess, householdSource, internetSource} from '../src/household-access.ts';
test('all 25 exact census scopes have independently dated household and internet survey data',()=>{
 const census=JSON.parse(fs.readFileSync('public/data/socioeconomic.json','utf8'));
 assert.equal(census.population.areas.length,25);
 for(const area of census.population.areas) assert.ok(householdAccess(area.id,area.value,census.population.asOf),area.id);
 const province=householdAccess('palawan-province',968795,'2024-07-01')!;
 const city=householdAccess('puerto-princesa',316384,'2024-07-01')!;
 assert.equal(province.households2024,246439);assert.equal(province.internetDenominator2020,230809);
 assert.equal(province.internetPercent2020.toFixed(1),'37.7');assert.equal(city.internetPercent2020.toFixed(1),'59.7');
 const narra=householdAccess('narra',80572,'2024-07-01')!;
 assert.equal(narra.mobile,9564);assert.equal(narra.internetHouseholds2020,10257);
 assert.equal(narra.internetPercent2020.toFixed(1),'52.6');
 assert.notEqual(householdSource.date,internetSource.date);
});
test('source dashes remain null and no wrong-area or wrong-census fallback',()=>{
 const kalayaan=householdAccess('kalayaan',406,'2024-07-01')!;
 assert.equal(kalayaan.wired,null);assert.equal(kalayaan.satellite,null);assert.equal(kalayaan.mobile,6);
 assert.equal(kalayaan.households2024,97);assert.equal(kalayaan.internetDenominator2020,35);
 assert.equal(householdAccess('kalayaan',405,'2024-07-01'),null);
 assert.equal(householdAccess('kalayaan',406,'2020-05-01'),null);
 assert.equal(householdAccess('',406,'2024-07-01'),null);
});
