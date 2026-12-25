import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {describeStatisticalArea} from '../src/socioeconomic-panel.ts';
const d=JSON.parse(readFileSync(new URL('../public/data/socioeconomic.json',import.meta.url),'utf8'));
test('province and city display independent scope, real price basis and projection denominator',()=>{
 const province=describeStatisticalArea(d,'palawan-province')!;
 const city=describeStatisticalArea(d,'puerto-princesa')!;
 assert.ok(province.lines.includes('Official province, excluding Puerto Princesa; includes other islands'));
 assert.ok(city.lines.includes('Separate highly urbanized city'));
 assert.ok(province.lines.some(l=>l.includes('2025 real GDP: ₱130,960,000,000 (constant 2018 prices)')));
 assert.ok(city.lines.some(l=>l.includes('2025 real GDP: ₱68,000,000,000 (constant 2018 prices)')));
 assert.ok(city.lines.some(l=>l.includes('not the census count above')));
 assert.ok(city.lines.some(l=>l.includes('Services: 76.2% of real GDP')));
 assert.equal(city.industryLines.length,15);
 assert.ok(city.sources.some(s=>s.id==='regional-ppa'&&s.locator));
});
test('municipality not assigned GDP, industry share, or province-level scope',()=>{
 const a=describeStatisticalArea(d,'coron')!;
 assert.ok(a.lines.some(l=>l.includes('Municipal GDP not available')));
 assert.ok(a.lines.some(l=>l.includes('69,439')));
 assert.equal(a.industryLines.length,0);
 assert.ok(!a.sources.some(s=>s.id.startsWith('gdp')));
 assert.equal(describeStatisticalArea(d,'not-a-location'),null);
});
test('reference period updates from data rather than hardcoded year',()=>{
 const changed=structuredClone(d);changed.economy.year=2027;
 const a=describeStatisticalArea(changed,'palawan-province')!;
 assert.ok(a.lines.some(l=>l.startsWith('2027 real GDP:')));
 assert.ok(!a.lines.some(l=>l.startsWith('2025 real GDP:')));
});
