import assert from 'node:assert/strict'
import test from 'node:test'
import {metrics,portShares,portRegion,selectedPorts,maritimePeriod,comparison2024,earlierPortValues,maritimeChange} from '../src/maritime-statistics.ts'
test('period is H1 not annual or live',()=>{assert.equal(maritimePeriod.start,'2025-01-01');assert.equal(maritimePeriod.end,'2025-06-30')})
test('verified selected office values do not double count nested port offices',()=>{assert.equal(selectedPorts.length,4);assert.equal(new Set(selectedPorts.map(x=>x.ppaOffice)).size,4);assert.equal(portRegion.cargoTonnes,4896766);assert.equal(portRegion.passengerMovements,631876);assert.equal(portRegion.shipCalls,8222);assert.equal(selectedPorts[2].passengerMovements,249672)})
test('partial shares use regional denominator',()=>{for(const key of Object.keys(metrics) as (keyof typeof metrics)[]){const shares=portShares(key);assert.ok(shares.every(row=>row.share>=0&&row.share<=1));assert.ok(shares.reduce((sum,row)=>sum+row.share,0)<1)}})

test('matched preliminary release comparison preserves official totals and unknown values',()=>{
 assert.equal(comparison2024.label,'January–June 2024');
 assert.deepEqual(earlierPortValues['palawan-pmo'],{cargoTonnes:4198063,passengerMovements:490746,shipCalls:6016});
 const calls=maritimeChange('palawan-pmo','shipCalls');assert.equal(calls?.later,8222);assert.ok(Math.abs((calls?.changePercent??0)-36.67)<.01);
 assert.equal(maritimeChange('el-nido','passengerMovements')?.earlier,null);assert.equal(maritimeChange('el-nido','passengerMovements')?.changePercent,null);
 assert.equal(maritimeChange('unknown','shipCalls'),null);
})
