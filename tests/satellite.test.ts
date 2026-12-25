import assert from 'node:assert/strict';
import test from 'node:test';
import {defaultSatelliteDate,satelliteTiles,satelliteDetails} from '../src/satellite.ts';
test('NASA date pinned to verified historical observation, not current time',()=>{
 assert.equal(defaultSatelliteDate,'2024-12-17');
 assert.match(satelliteTiles(defaultSatelliteDate)[0],/2024-12-17\/GoogleMapsCompatible_Level9\/\{z\}\/\{y\}\/\{x\}/);
 assert.match(satelliteDetails.notice,/not a current street-level/);
});
test('reject invalid calendar dates and injection',()=>{
 for(const date of ['2024-2-01','2024-02-31','1999-01-01','9999-01-01','../2024-12-17'])assert.throws(()=>satelliteTiles(date));
 assert.ok(satelliteTiles('2024-02-29').length===1);
});
