import assert from 'node:assert/strict';
import test from 'node:test';
import {changeFlightAltitude,altitudeKey,planFlightCamera,flightDefaults} from '../src/flight-camera.ts';
test('ascend, descend, opposing inputs and altitude limits are bounded',()=>{
 assert.ok(changeFlightAltitude(200,1,.06)>200);assert.ok(changeFlightAltitude(200,-1,.06)<200);
 assert.equal(changeFlightAltitude(35,-1,1),flightDefaults.minAglM);assert.equal(changeFlightAltitude(3000,1,1),flightDefaults.maxAglM);
 assert.equal(altitudeKey(new Set(['r','f'])),0);assert.equal(changeFlightAltitude(200,1,100),changeFlightAltitude(200,1,.06));
});
test('sparse ridge in view corridor raises camera above nominal surface clearance',()=>{
 const plan=planFlightCamera({lng:118,lat:10},90,200,p=>p.lng>118.0007&&p.lng<118.0025?400:10);
 assert.equal(plan.status,'ready');if(plan.status==='ready'){assert.ok(plan.cameraAltM>=500);assert.ok(plan.actualAglM>200);assert.equal(plan.targetElevationM,10);}
});
test('missing samples refuse the camera update rather than inventing elevations',()=>{
 const plan=planFlightCamera({lng:118,lat:10},90,200,p=>p.lng>118.001?null:10);
 assert.equal(plan.status,'unknown');
 assert.equal(planFlightCamera({lng:118,lat:10},90,200,()=>null).status,'unknown');
});
