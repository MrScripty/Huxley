import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const d=JSON.parse(readFileSync(new URL('../public/data/resources-social.json',import.meta.url),'utf8'));
test('every statistic has dated scope, explicit unit, attribution and unique key',()=>{
  const scopes=new Set(d.scopes.map(s=>s.id));
  const sources=new Set(d.sources.map(s=>s.id));
  assert.equal(new Set(d.series.map(s=>s.id)).size,d.series.length);
  for(const s of d.series){
    assert.ok(scopes.has(s.scopeId)&&sources.has(s.sourceId)&&s.unit);
    assert.ok(Object.entries(s.values).every(([year,v])=>Number(year)>=2021&&Number(year)<=2025&&Number.isFinite(v)&&v>=0));
    if(s.confirmed2025SourceId)assert.ok(sources.has(s.confirmed2025SourceId));
  }
  for(const s of d.sources)assert.ok(s.url.startsWith('https:')&&s.license.includes('CC BY 4.0')&&s.release&&s.locator);
});
test('fisheries total reconciles with subsectors and remains combined scope',()=>{
  const rec=id=>d.series.find(s=>s.id===id);
  for(const y of ['2024','2025']){
    const parts=['aquaculture','fish-commercial','inland-municipal','marine-municipal'].map(rec);
    assert.ok(parts.every(s=>s.scopeId==='palawan-plus-ppc'));
    assert.ok(Math.abs(parts.reduce((sum,s)=>sum+s.values[y],0)-rec('fish-total').values[y])<0.02);
  }
  assert.equal(rec('fish-total').values[2025],415116.28);
  assert.equal(rec('palay-production').values[2025],454528);
  assert.equal(rec('palay-production').scopeId,'palawan-production-scope');
});
test('province and HUC poverty figures are separate and not combined',()=>{
  const a=d.series.find(s=>s.id==='palawan-province-family-poverty');
  const b=d.series.find(s=>s.id==='puerto-princesa-family-poverty');
  assert.equal(a.values[2025],11.3);
  assert.equal(b.values[2025],2.9);
  assert.equal(a.scopeId,'palawan-province');
  assert.equal(b.scopeId,'puerto-princesa');
});
