import assert from 'node:assert/strict';import test from 'node:test';import {readFileSync} from 'node:fs';
import {parseAirportObservation,airportState} from '../src/airport-weather.ts';
const raw=JSON.parse(readFileSync(new URL('./fixtures/rpvp-iem-2026-12-26.json',import.meta.url),'utf8'));
const now=Date.parse('2026-12-26T13:07:00Z');
test('actual RPVP source observation retains time, distinct generation and measured units',()=>{
 const o=parseAirportObservation(raw,now);assert.equal(o.observedAt,'2026-12-26T12:00:00Z');assert.equal(o.generatedAt,'2026-12-26T13:06:46Z');
 assert.ok(o.readings.some(r=>r.label==='Air temperature'&&r.value==='28.0 °C'));
 assert.ok(o.readings.some(r=>r.label==='Visibility'&&r.value==='≥10 km (METAR 9999)'));
 assert.ok(o.readings.some(r=>r.label==='Altimeter setting (QNH)'&&r.value==='1012 hPa'));
 assert.ok(!o.readings.some(r=>r.label==='Measured sea-level pressure'));
 assert.match(airportState(o,false,now),/^Recent/);assert.match(airportState(o,false,now+7200000),/^Stale/);
 assert.match(airportState(o,true,now),/^Refresh unavailable/);assert.match(airportState(undefined,true,now),/^Unavailable/);
});
test('station identity, timestamp order, raw time identity and malformed values fail closed',()=>{
 assert.throws(()=>parseAirportObservation({...raw,id:'RPLL'},now));
 assert.throws(()=>parseAirportObservation({...raw,generated_at:'2026-12-26T14:00:00Z'},now));
 assert.throws(()=>parseAirportObservation({...raw,last_ob:{...raw.last_ob,raw:'RPVP 261300Z 00000KT'}},now));
 assert.throws(()=>parseAirportObservation({...raw,last_ob:{...raw.last_ob,'airtemp[F]':'82.4'}},now));
 assert.throws(()=>parseAirportObservation(null,now));
});
