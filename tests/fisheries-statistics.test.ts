import assert from 'node:assert/strict'
import test from 'node:test'
import {fisheriesSource,totals,subsectors,fisheriesShares,majorProduction2025,percentChange} from '../src/fisheries-statistics.ts'
test('source scope includes Puerto Princesa and dates annual figures',()=>{assert.match(fisheriesSource.geography,/including Puerto Princesa/);assert.equal(fisheriesSource.released,'2026-03-24');assert.equal(totals[2025],415116.28)})
test('subsector sums reconcile at source precision and distinguish change',()=>{for(const y of [2024,2025] as const){assert.ok(Math.abs(subsectors.reduce((sum,row)=>sum+row[y],0)-totals[y])<0.01);assert.ok(Math.abs(fisheriesShares(y).reduce((sum,row)=>sum+row.share,0)-1)<1e-8)}assert.equal(percentChange(0,10),null);assert.ok(Math.abs(percentChange(totals[2024],totals[2025])!-1.326)<0.01)})
test('major reported groups are selected volume not an invented exhaustive census',()=>{assert.equal(majorProduction2025.length,12);assert.equal(majorProduction2025[0].tonnes,279989.34);assert.ok(majorProduction2025.reduce((s,r)=>s+r.tonnes,0)<totals[2025])})
