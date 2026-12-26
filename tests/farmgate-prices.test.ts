import assert from 'node:assert/strict';import test from 'node:test';
import {farmgateSource,farmgateRows,farmgateMonths,farmgateAreas,farmgateUnit,farmgateComparison,latestFarmgateMonth} from '../src/farmgate-prices.ts';
test('official farmgate prices maintain independent geography and same-month values',()=>{
 assert.deepEqual(farmgateAreas.map(r=>r.psgc),['1705300000','1731500000']);assert.equal(latestFarmgateMonth,'2026-09');
 const values=(c:string,m:string)=>farmgateComparison(c,m).map(r=>r.value);
 assert.deepEqual(values('Cattle for Slaughter','2026-09'),[220.05,200]);
 assert.deepEqual(values('Hog for Slaughter','2026-09'),[121.01,135.14]);
 assert.deepEqual(values('Chicken egg, Layer','2026-09'),[8.29,8]);
 assert.deepEqual(values('Chicken egg, Layer','2026-10'),[null,null]);
 assert.deepEqual(values('Hog for Slaughter','2025-09'),[140.73,null]);
 assert.deepEqual(values('Broiler Chicken','2026-09'),[null,null]);
 assert.equal(farmgateUnit('Native/Improved Chicken'),'PHP/kg liveweight');assert.equal(farmgateUnit('Duck egg'),'PHP/piece');
 assert.equal(farmgateRows.length,16);assert.equal(farmgateMonths.length,24);
 for(const r of farmgateRows){assert.equal(r.values.length,24);assert.ok(r.values.every(x=>x===null||x>0));}
 assert.equal(farmgateSource.csvSha256,'9b0674ae8dfce3624376ff53f295de20ec30ca9f7c2c267a024347819b36344c');
});