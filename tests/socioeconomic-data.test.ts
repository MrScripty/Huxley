import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const data = JSON.parse(readFileSync(new URL('../public/data/socioeconomic.json', import.meta.url), 'utf8'));
test('all 23 municipalities reconcile to the province, excluding the HUC', () => {
  const {asOf,areas}=data.population;
  assert.equal(asOf,'2024-07-01');
  assert.equal(new Set(areas.map(a=>a.id)).size,areas.length);
  const mun=areas.filter(a=>a.level==='municipality');
  assert.equal(mun.length,23);
  assert.ok(mun.every(a=>a.parentId==='palawan-province' && Number.isSafeInteger(a.value) && a.value>0));
  const province=areas.find(a=>a.id==='palawan-province');
  assert.equal(province.value,968795);
  assert.equal(mun.reduce((n,a)=>n+a.value,0),province.value);
  const city=areas.find(a=>a.id==='puerto-princesa');
  assert.equal(city.level,'highly-urbanized-city');
  assert.equal(city.value,316384);
  assert.equal(city.parentId,undefined);
});
test('GDP is only attached to independently reported province/HUC; no municipal estimate',()=>{
  assert.equal(data.economy.year,2025);
  assert.equal(data.economy.priceBasis,'constant 2018 prices');
  assert.deepEqual(data.economy.areas.map(a=>a.id),['palawan-province','puerto-princesa']);
  assert.deepEqual(data.economy.areas.map(a=>a.realGdpPhp),[130960000000,68000000000]);
  for(const a of data.economy.areas){
    assert.equal(a.majorSectorShares.length,3);
    assert.equal(a.industryShares.length,15);
    assert.ok(Math.abs(a.majorSectorShares.reduce((sum,s)=>sum+s.sharePercent,0)-100)<0.2);
    assert.ok([...a.majorSectorShares,...a.industryShares].every(s=>Number.isFinite(s.sharePercent)&&s.sharePercent>=0&&s.sharePercent<=100));
  }
});
test('all published values resolve to dated attributed HTTPS sources',()=>{
  const ids=new Set(data.sources.map(s=>s.id));
  assert.equal(ids.size,data.sources.length);
  for(const s of data.sources){
    assert.equal(new URL(s.url).protocol,'https:');
    assert.match(s.release,/^\d{4}-\d{2}-\d{2}$/);
    assert.ok(s.locator && s.license && s.attribution);
  }
  for(const a of data.population.areas) assert.ok(ids.has(a.sourceId));
  for(const a of data.economy.areas) {
    assert.ok(ids.has(a.gdpSourceId)&&ids.has(a.perCapitaSourceId));
    for(const s of [...a.majorSectorShares,...a.industryShares]) assert.ok(ids.has(s.sourceId));
  }
});
