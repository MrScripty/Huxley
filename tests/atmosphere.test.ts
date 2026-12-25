import assert from 'node:assert/strict';
import test from 'node:test';
import {daylight} from '../src/atmosphere.ts';
test('solar-driven appearance changes continuously from twilight to midday',()=>{
 const midnight=daylight({elevation:-40,azimuth:90}),midday=daylight({elevation:85,azimuth:270});
 assert.ok(Number(midnight.light.intensity)<Number(midday.light.intensity));assert.equal(midnight.shade,0);assert.ok(midday.shade>0);
 assert.equal(midnight.altitude,0);assert.equal(midday.direction,270);
 assert.notEqual(midnight.sky['sky-color'],midday.sky['sky-color']);
 const a=daylight({elevation:14.999,azimuth:90}),b=daylight({elevation:15.0001,azimuth:90});
 assert.ok(Math.abs(Number(a.light.intensity)-Number(b.light.intensity))<0.001);
});
test('normalizes azimuth and refuses invalid geometry',()=>{
 assert.equal(daylight({elevation:30,azimuth:-90}).direction,270);
 assert.equal(daylight({elevation:100,azimuth:720}).altitude,90);
 assert.throws(()=>daylight({elevation:NaN,azimuth:0}));
});
