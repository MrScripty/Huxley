import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {joinAdministrativePopulation,administrativeSelection} from '../src/administrative-overlay.ts';
const load=(name:string)=>JSON.parse(readFileSync(new URL('../public/data/'+name,import.meta.url),'utf8'));
const geometry=load('administrative-boundaries.geojson'), census=load('socioeconomic.json'), crosswalk=load('administrative-crosswalk.json');
test('all 23 actual geometry features resolve to correct census population and click selection',()=>{
 const r=joinAdministrativePopulation(geometry,census,crosswalk);
 assert.equal(r.geometry.features.length,23);
 assert.deepEqual(r.missing,['Kalayaan']);
 assert.equal(r.asOf,'2024-07-01');
 for(const f of r.geometry.features){
  const row=census.population.areas.find(a=>a.id===f.properties.id);
  const click=administrativeSelection(f.properties)!;
  assert.equal(click.id,row.id);assert.equal(click.name,row.name);
  assert.equal(click.population,row.value);assert.equal(click.asOf,census.population.asOf);
  assert.equal(click.scope,row.level);
 }
 const huc=r.geometry.features.find(f=>f.properties.id==='puerto-princesa')!;
 assert.equal(administrativeSelection(huc.properties)?.population,316384);
 assert.equal(administrativeSelection(huc.properties)?.scope,'highly-urbanized-city');
 assert.ok(!r.geometry.features.some(f=>f.properties.id==='palawan-province'||f.properties.id==='kalayaan'));
 assert.equal(r.geometry.features.filter(f=>f.properties.scope==='municipality').reduce((n,f)=>n+f.properties.population!,0),968795-406);
});
test('mismatched PSGC, duplicate feature and aggregate replacement fail closed',()=>{
 const wrong=structuredClone(geometry);wrong.features[0].properties.psgc10='1731500000';
 assert.throws(()=>joinAdministrativePopulation(wrong,census,crosswalk),/mismatch/);
 const duplicated=structuredClone(geometry);duplicated.features.push(duplicated.features[0]);
 assert.throws(()=>joinAdministrativePopulation(duplicated,census,crosswalk),/duplicate/);
 const aggregate=structuredClone(geometry);aggregate.features[0].properties.id='palawan-province';aggregate.features[0].properties.psgc10='1705300000';
 assert.throws(()=>joinAdministrativePopulation(aggregate,census,crosswalk),/Aggregate/);
 const altered=structuredClone(census);altered.population.areas.find(a=>a.id==='puerto-princesa').parentId='palawan-province';
 assert.throws(()=>joinAdministrativePopulation(geometry,altered,crosswalk),/Independent city/);
});
test('invalid population stays unavailable rather than zero; no selection without validated click format',()=>{
 const altered=structuredClone(census);
 altered.population.areas.find(a=>a.id==='coron').value='69439';
 const r=joinAdministrativePopulation(geometry,altered,crosswalk);
 const p=r.geometry.features.find(f=>f.properties.id==='coron')!.properties;
 assert.equal(administrativeSelection(p)?.population,null);
 assert.equal(administrativeSelection({id:'coron',population:69439}),null);
});
