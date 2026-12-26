import assert from 'node:assert/strict'
import test from 'node:test'
import {mlabCityPerformance as d,mlabScopeNote} from '../src/mlab-performance.ts'
test('October 2026 city aggregate preserves source populations, geography, distributions and manifest hash',()=>{
 assert.deepEqual([d.area,d.countryCode,d.subdivisionCode,d.subdivision],['Puerto Princesa City','PH','41','Mimaropa']);
 assert.deepEqual([d.periodStart,d.periodEndExclusive],['2026-10-01','2026-11-01']);
 assert.deepEqual([d.downloads.tests,d.uploads.tests],[4601,3163]);
 assert.equal(d.downloads.medianMbps,39.9120286812664);assert.equal(d.uploads.medianMbps,24.10958169915949);
 assert.equal(d.downloads.medianMinimumRttMs,36.194);
 for(const s of [d.downloads,d.uploads])assert.ok(s.p25Mbps<s.medianMbps&&s.medianMbps<s.p75Mbps);
 assert.equal(d.license,'CC0 1.0');
 assert.equal(d.downloadSha256,'77f6717b2a25977ef068cd1b4bfeea9dd59bd72e222b0c6b741e06dc32e3524c');
 assert.equal(d.uploadSha256,'22560fa4495f50400a36eb7b19c11cfa1b143942af89546623e95ffee796898e');
 assert.match(mlabScopeNote,/IP geolocation/);assert.match(mlabScopeNote,/Fixed\/mobile mix unknown/);assert.match(mlabScopeNote,/Western Visayas.*Roxas/);
});
