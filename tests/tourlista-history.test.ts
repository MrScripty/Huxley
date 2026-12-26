import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {tourlistaAnnual,tourlistaPartial,tourlistaDestinations,tourlistaLinks,tourlistaScope,tourlistaLimitations,tourlistaAnnualGrowth} from '../src/tourlista-history.ts';
test('reported TourLISTA annual totals, partial period and destination facts match the dated source receipt',()=>{
 const receipt=JSON.parse(readFileSync(new URL('../docs/tourlista-recent-receipt.json',import.meta.url),'utf8'));
 assert.deepEqual(tourlistaAnnual,receipt.annualTotals);assert.deepEqual(tourlistaPartial,receipt.partial);assert.deepEqual(tourlistaDestinations,receipt.selectedDestinations);
 assert.deepEqual(tourlistaLinks.map(x=>x.url),Object.values(receipt.sources).map((x:any)=>x.url));
 assert.equal(tourlistaAnnual[1].domestic+tourlistaAnnual[1].foreign,tourlistaAnnual[1].total);
 assert.equal(tourlistaPartial.domestic+tourlistaPartial.foreign,tourlistaPartial.total);
 assert.equal(tourlistaAnnual[0].domestic,null);assert.equal(tourlistaAnnual[0].foreign,null);
 assert.equal(tourlistaAnnualGrowth().toFixed(2),'7.76');
 assert.ok(tourlistaDestinations.reduce((n,r)=>n+r.annual2025,0)<tourlistaAnnual[1].total);
 assert.ok(tourlistaDestinations.reduce((n,r)=>n+r.janJun2026,0)<tourlistaPartial.total);
});
test('scope and period avoid unique people, full-year extrapolation and incompatible accounting',()=>{
 assert.match(tourlistaScope,/including Puerto Princesa City/);assert.match(tourlistaScope,/Overnight/);assert.match(tourlistaScope,/excludes same-day/);assert.match(tourlistaScope,/not a unique-person count/);
 assert.match(tourlistaLimitations,/not independently downloaded/);assert.match(tourlistaLimitations,/rounded 2025 total/);
 assert.match(tourlistaLimitations,/partial period, not annualized/);assert.match(tourlistaLimitations,/uncertain city coverage/);assert.match(tourlistaLimitations,/do not join/);assert.match(tourlistaLimitations,/GDP/);
});
