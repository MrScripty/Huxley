import assert from 'node:assert/strict'
import test from 'node:test'
import {airPassengerTotals,airSources,totalReportedPassengers} from '../src/air-passenger-statistics.ts'
test('historical selected commercial passenger totals',()=>{assert.equal(totalReportedPassengers(2025),2723375);assert.equal(totalReportedPassengers(2024),2565282);assert.equal(airPassengerTotals[0][2025],2020527)})
test('source row provenance and archive identities',()=>{for(const year of [2024,2025] as const){assert.equal(airSources[year].sha256.length,64);assert.ok(airPassengerTotals.every(row=>row[year]>0));const rows=airPassengerTotals.flatMap(r=>[...r[year===2024?'rows2024':'rows2025']]);assert.equal(new Set(rows).size,rows.length)}})
