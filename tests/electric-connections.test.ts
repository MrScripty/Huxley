import assert from 'node:assert/strict'
import test from 'node:test'
import {electricConnections,electrificationSource,connectionPercent} from '../src/electric-connections.ts'
test('historical data period is explicit',()=>assert.equal(electrificationSource.referenceDate,'2024-12-31'))
test('counts reconcile and percentage matches reported rounding',()=>{for(const row of electricConnections){assert.equal(row.served+row.unserved,row.potential);assert.equal(Math.round(connectionPercent(row.served,row.potential)!),row.publishedPercent)}assert.equal(electricConnections[0].served,215892)})
test('invalid denominators are unavailable, not zero',()=>{assert.equal(connectionPercent(0,0),null);assert.equal(connectionPercent(12,10),null);assert.equal(connectionPercent(0,10),0)})
