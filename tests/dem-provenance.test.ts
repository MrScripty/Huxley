import assert from 'node:assert/strict';
import test from 'node:test';
import {demSampleSpacingM,sameProbe,displayDemElevation} from '../src/hazards/provenance.ts';
test('z12 Palawan nominal grid is near 38m, not 150m; z14 about 9.4m',()=>{
 assert.ok(demSampleSpacingM(10,12)>37&&demSampleSpacingM(10,12)<39);
 assert.ok(demSampleSpacingM(10,14)>9&&demSampleSpacingM(10,14)<10);
 assert.equal(demSampleSpacingM(10,12)/demSampleSpacingM(10,14),4);
 assert.throws(()=>demSampleSpacingM(95,12));
});
test('nearest DEM presentation preserves unknown and does not imply decimetre precision',()=>{
 assert.equal(displayDemElevation(12.36),'≈ 12 m');
 assert.equal(displayDemElevation(0),'≈ 0 m');
 assert.equal(displayDemElevation(null),'Unavailable');
 assert.equal(displayDemElevation(NaN),'Unavailable');
});
test('old tile request cannot silently stand for a changed probe',()=>{
 assert.ok(sameProbe({lng:118.7,lat:9.7},{lng:118.7,lat:9.7}));
 assert.equal(sameProbe({lng:118.7,lat:9.7},{lng:118.7,lat:9.70001}),false);
});
