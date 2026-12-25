import assert from 'node:assert/strict'
import test from 'node:test'
import {metrics,portShares,portRegion,selectedPorts,maritimePeriod} from '../src/maritime-statistics.ts'
test('period is H1 not annual or live',()=>{assert.equal(maritimePeriod.start,'2025-01-01');assert.equal(maritimePeriod.end,'2025-06-30')})
test('verified selected office values do not double count nested port offices',()=>{assert.equal(selectedPorts.length,4);assert.equal(new Set(selectedPorts.map(x=>x.ppaOffice)).size,4);assert.equal(portRegion.cargoTonnes,4896766);assert.equal(portRegion.passengerMovements,631876);assert.equal(portRegion.shipCalls,8222);assert.equal(selectedPorts[2].passengerMovements,249672)})
test('partial shares use regional denominator',()=>{for(const key of Object.keys(metrics) as (keyof typeof metrics)[]){const shares=portShares(key);assert.ok(shares.every(row=>row.share>=0&&row.share<=1));assert.ok(shares.reduce((sum,row)=>sum+row.share,0)<1)}})
