import test from 'node:test';import assert from 'node:assert/strict';
import {planImmersivePose,readActualPose,applyImmersivePose} from '../src/immersive-camera.ts';
import maplibregl,{type Map as GLMap} from 'maplibre-gl';
const {MercatorCoordinate}=maplibregl;
const origin={lng:118.7384,lat:9.7392};
test('first-person ground and flight eye altitude, terrain unknown refusal',()=>{
 const flat=()=>120;const walk=planImmersivePose(origin,90,'walk','first',83,1.7,flat)!;
 assert.equal(walk.camera,origin);assert.equal(walk.cameraM,121.7);assert.ok(walk.target.lng>origin.lng);assert.ok(walk.targetM<walk.cameraM);
 const fly=planImmersivePose(origin,0,'fly','first',72,200,flat)!;assert.equal(fly.cameraM,320);
 assert.equal(planImmersivePose(origin,0,'walk','first',83,1.7,()=>null),null);
});
test('third-person camera follows behind, checks its own elevation',()=>{
 const p=planImmersivePose(origin,90,'drive','third',83,2.4,()=>120)!;assert.ok(p.camera.lng<origin.lng);assert.equal(p.cameraM,124.9);assert.ok(p.target.lng>origin.lng);
 assert.equal(planImmersivePose(origin,90,'drive','third',83,2.4,p=>p===origin?120:null),null);
});
test('public zoom/elevation reconstruction matches known mercator geometry',()=>{
 const fake={getCanvas:()=>({clientHeight:800}),getCenter:()=>origin,getPitch:()=>0,getBearing:()=>0,getZoom:()=>20,getVerticalFieldOfView:()=>45,getCenterElevation:()=>120} as unknown as GLMap;
 const p=readActualPose(fake)!;const c=MercatorCoordinate.fromLngLat(origin,120);const d=400/Math.tan(Math.PI/8)/(512*2**20);assert.ok(Math.abs(p.cameraM-new MercatorCoordinate(c.x,c.y,c.z+d).toAltitude())<1e-8);assert.ok(Math.abs(p.camera.lng-origin.lng)<1e-9);
});
test('calculated pose rejected rather than clamping and shifting eye position',()=>{
 let jumps=0;const map={calculateCameraOptionsFromTo:()=>({zoom:25,pitch:80}),getMaxZoom:()=>22,getMaxPitch:()=>85,jumpTo:()=>jumps++} as unknown as GLMap;
 assert.equal(applyImmersivePose(map,planImmersivePose(origin,0,'walk','first',80,1.7,()=>0)!),null);assert.equal(jumps,0);
});
