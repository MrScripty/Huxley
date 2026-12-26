import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compareAreas} from '../src/area-comparison.ts';
const socio=JSON.parse(readFileSync(new URL('../public/data/socioeconomic.json',import.meta.url),'utf8'));
const resources=JSON.parse(readFileSync(new URL('../public/data/resources-social.json',import.meta.url),'utf8'));
test('province and independent city have source-backed dimensions with independent reference dates',()=>{
 const report=compareAreas(socio,resources,'palawan-province','puerto-princesa')!;
 const row=(label:string)=>report.rows.find(r=>r.label===label)!;
 assert.equal(row('Population (2024 census)').first?.value,968795);assert.equal(row('Population (2024 census)').second?.value,316384);
 assert.equal(row('Population (2024 census)').first?.date,'2024-07-01');
 assert.equal(row('Real GDP').first?.value,130960000000);assert.equal(row('Real GDP').second?.value,68000000000);assert.equal(row('Real GDP').first?.date,'2025');assert.match(row('Real GDP').first?.basis??'',/constant 2018/);
 assert.equal(row('Real GDP per capita').second?.value,196934);assert.match(row('Real GDP per capita').second?.basis??'',/projection/);
 assert.equal(row('Average annual family income').first?.value,279410);assert.equal(row('Average annual family income').second?.value,396390);assert.match(row('Average annual family income').second?.basis??'',/preliminary/);
 assert.equal(row('Family poverty incidence').second?.value,2.9);assert.equal(row('Education sector').first?.unit,'%');
 assert.match(row('Education sector').first?.basis??'',/not local service availability/);
 assert.ok(report.rows.every(r=>r.first?.source.url&&r.second?.source.url));
});
test('municipalities receive exact census geography and no aggregate GDP or social spillover',()=>{
 const report=compareAreas(socio,resources,'aborlan','kalayaan')!;
 assert.equal(report.rows[0].first?.value,39972);assert.equal(report.rows[0].second?.value,406);
 assert.equal(report.rows.find(r=>r.label==='Land area (official 2019 denominator)')?.first?.value,642.85);
 assert.equal(report.rows.find(r=>r.label==='Population density (2024 census)')?.second?.value,461);
 assert.ok(report.rows.filter(r=>!['Population (2024 census)','Land area (official 2019 denominator)','Population density (2024 census)'].includes(r.label)).every(r=>r.first===null&&r.second===null));
 assert.equal(compareAreas(socio,resources,'aborlan','aborlan'),null);
 assert.equal(compareAreas(socio,resources,'unknown','aborlan'),null);
});
test('mislabelled, source missing, duplicate and combined-geography series are not used',()=>{
 const clone=structuredClone(resources);const a=clone.series.find((s:{id:string})=>s.id==='palawan-province-income');a.scopeId='palawan-plus-ppc';
 const b=clone.series.find((s:{id:string})=>s.id==='puerto-princesa-income');b.sourceId='missing';
 const report=compareAreas(socio,clone,'palawan-province','puerto-princesa')!;
 const income=report.rows.find(r=>r.label==='Average annual family income')!;assert.equal(income.first,null);assert.equal(income.second,null);
 const corrupted=structuredClone(socio);corrupted.population.areas.push({...corrupted.population.areas[0]});
 assert.equal(compareAreas(corrupted,resources,'palawan-province','puerto-princesa'),null);
});
