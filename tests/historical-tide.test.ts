import assert from 'node:assert/strict';import test from 'node:test';import fs from 'node:fs';import crypto from 'node:crypto';
import {parseHistoricalTide,summarizeTide} from '../src/hydrology/tide-record.ts';
const raw=fs.readFileSync(new URL('../public/data/puerto-princesa-tide-2013-11.csv',import.meta.url));
test('pinned station subset preserves 120 hourly timestamps, 19 missing, exact range and source bytes',()=>{
 assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),'aa8ae2c2f83b357ece6b3ac4c3cf4b1bfc8321a8c31164f9dabcff4cc5fed1df');const s=parseHistoricalTide(raw.toString()),v=summarizeTide(s);
 assert.equal(s.length,120);assert.equal(v.count,101);assert.equal(v.missing,19);assert.equal(v.min?.relativeLevelM,1.16);assert.equal(v.max?.relativeLevelM,2.91);assert.equal(v.max?.timeUtc,'2013-11-07T17:00:00Z');assert.equal(s[101].relativeLevelM,null);
});
test('wrong datum, units, quality or timestamps fail rather than silently convert',()=>{const s=raw.toString();assert.throws(()=>parseHistoricalTide(s.replace('station zero','MSL')));assert.throws(()=>parseHistoricalTide(s.replace('millimeters','meters')));assert.throws(()=>parseHistoricalTide(s.replace(',4,station zero',',1,station zero')));assert.throws(()=>parseHistoricalTide(s.replace('2013-11-06T01:00:00Z','2013-11-06T00:00:00Z')));});
