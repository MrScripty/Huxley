import assert from 'node:assert/strict';import test from 'node:test';
import {integrateDirectExposure,philippinesDayIntervals} from '../src/solar/exposure.ts';
test('unresolved daylight is not assumed clear or shadowed, known blocked rays remain zero',()=>{
 const r=integrateDirectExposure([
 {durationHours:1,elevationDeg:-5,incidence:0,coverageComplete:true,shadowed:false},
 {durationHours:2,elevationDeg:45,incidence:.5,coverageComplete:true,shadowed:false},
 {durationHours:3,elevationDeg:30,incidence:.5,coverageComplete:false,shadowed:false},
 {durationHours:4,elevationDeg:5,incidence:0,coverageComplete:false,shadowed:true},
 ]);
 assert.equal(r.daylightHours,9);assert.equal(r.visibleHours,2);assert.equal(r.blockedHours,4);assert.equal(r.unknownHours,3);assert.equal(r.beamEquivalentHours,1);assert.equal(r.potentialVisibleHoursUpper,5);assert.equal(r.potentialBeamHoursUpper,4);
});
test('Philippine local midnight and exact coverage of 24 hours',()=>{
 const r=philippinesDayIntervals('2026-12-25',10);assert.equal(r.length,144);assert.equal(r[0].time.toISOString(),'2026-12-24T16:05:00.000Z');assert.equal(r[143].time.toISOString(),'2026-12-25T15:55:00.000Z');
 assert.ok(Math.abs(r.reduce((a,b)=>a+b.durationHours,0)-24)<1e-10);
 assert.throws(()=>philippinesDayIntervals('2026-02-31'));assert.throws(()=>philippinesDayIntervals('2026-01-01',0));
});
test('bad incidence cannot silently count exposure',()=>{
 assert.throws(()=>integrateDirectExposure([{durationHours:1,elevationDeg:45,incidence:2,coverageComplete:true,shadowed:false}]));
});
