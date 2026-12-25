import assert from 'node:assert/strict'
import test from 'node:test'
import {zones,zonalSource,filterZonalSamples} from '../src/zonal-samples.ts'
test('historic official schedule identity and distinct source rows',()=>{assert.equal(zonalSource.effective,'2017-12-23');assert.equal(zonalSource.archiveSha256.length,64);assert.equal(new Set(zones.map(r=>r.row)).size,zones.length);assert.ok(zones.every(r=>r.phpPerM2>0))})
test('filter preserves exact locality and class instead of interpolating',()=>{const rr=filterZonalSamples('El Nido','RR');assert.equal(rr.length,3);assert.equal(rr.find(r=>r.row===3765)?.phpPerM2,12500);assert.equal(filterZonalSamples('Aborlan','CR').length,0);assert.equal(filterZonalSamples('','').length,11)})
