import assert from 'node:assert/strict';import test from 'node:test';import {readFileSync} from 'node:fs';
import {ppcwdServiceRows,ppcwdServiceCaveat,ppcwdSourceIndex,formatDistrictCount} from '../src/ppcwd-service.ts';
test('three public district month-end reports match the visually checked receipt',()=>{
 const receipt=JSON.parse(readFileSync(new URL('../docs/ppcwd-service-receipt.json',import.meta.url),'utf8'));
 assert.deepEqual(ppcwdServiceRows,receipt.rows);
 assert.equal(ppcwdSourceIndex,receipt.index);
 assert.deepEqual(ppcwdServiceRows.map(r=>[r.date,r.active,r.barangaysServed,r.totalBarangays,r.nonRevenueWaterYtdPercent]),[['2025-12-31',58841,53,66,18.88],['2026-06-30',59268,54,66,18.88],['2026-09-30',60055,54,66,18.83]]);
 for(const r of ppcwdServiceRows){assert.equal(r.active,r.metered);assert.equal(Number((100*r.barangaysServed/r.totalBarangays).toFixed(1)),r.reportedBarangayShare);assert.equal(r.continuityKpiRaw,'Y');assert.equal(r.continuityPercent,null);}
 assert.equal(formatDistrictCount(60055),'60,055');
});
test('service context does not infer numeric continuity, water losses or coverage',()=>{
 assert.match(ppcwdServiceCaveat,/not geographic or household coverage/);
 assert.match(ppcwdServiceCaveat,/not outage time or physical leakage alone/);
 assert.match(ppcwdServiceCaveat,/continuity percentage is not reported numerically and cannot be inferred/);
 assert.match(ppcwdServiceCaveat,/No live water-system uptime/);
});
