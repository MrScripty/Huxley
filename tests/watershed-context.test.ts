import test from 'node:test';
import assert from 'node:assert/strict';
import {watershedShares,puertoPrincesaWatershedTotalHa,watershedSource} from '../src/watershed-context.ts';
test('all eleven historical catchments reconcile with the published city-only total',()=>{
 const rows=watershedShares();
 assert.equal(rows.length,11);assert.equal(rows.reduce((s,r)=>s+r.hectares,0),puertoPrincesaWatershedTotalHa);
 assert.equal(rows[0].name,'Babuyan');assert.equal(rows[0].hectares,28786);
 assert.equal(rows[0].share.toFixed(2),'24.90');
 assert.equal(rows.at(-1)?.name,'Sabang');
 assert.ok(Math.abs(rows.reduce((s,r)=>s+r.share,0)-100)<1e-10);
 assert.equal(watershedSource.surveyYear,null);
});
