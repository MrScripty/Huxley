import test from 'node:test';
import assert from 'node:assert/strict';
import {inflationRelease,inflationForArea,inflationRows} from '../src/market-inflation.ts';
import {planningVerificationReferences} from '../src/planning-zones.ts';
test('official CPI scope, two published months, rates and missing municipal data',()=>{
 const province=inflationForArea('palawan-province')!,city=inflationForArea('puerto-princesa')!;
 assert.equal(inflationRelease.released,'2026-12-10');
 assert.deepEqual(province[0],{category:'All items',october:6.3,november:6.2});
 assert.deepEqual(city[0],{category:'All items',october:5,november:4.2});
 assert.equal(city.find(row=>row.category==='Housing, water, electricity, gas and other fuels')?.november,-0.6);
 assert.equal(province.find(row=>row.category==='Transport')?.november,19.6);
 assert.equal(province.length,inflationRows.length);
 assert.equal(inflationForArea('aborlan'),null);
 assert.equal(inflationForArea(''),null);
 assert.notEqual(inflationRelease.cityUrl,inflationRelease.provinceUrl);
});
test('official zoning references have explicit geographic scope and dates; no geometry or current legal claim',()=>{
 assert.equal(planningVerificationReferences.length,3);
 for(const item of planningVerificationReferences){assert.match(item.url,/^https:\/\/(?:ocbo\.puertoprincesa\.ph|pcsd\.gov\.ph|puertoprincesa\.ph)\//);assert.ok(item.scope);assert.ok(item.date);assert.ok(item.authority)}
 assert.match(planningVerificationReferences[0].detail,/Link only/);
 assert.match(planningVerificationReferences[0].detail,/not been established/);
 assert.match(planningVerificationReferences[1].date,/2025/);
});
