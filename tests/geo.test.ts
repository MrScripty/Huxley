import assert from 'node:assert/strict';
import test from 'node:test';
import {destination,solarPosition,screening,constrainRoad} from '../src/geo.ts';
test('geodesic cardinal movements are metrically plausible',()=>{const p={lat:0,lng:0};const next=destination(p,0,1000); assert.ok(Math.abs(next.lat-0.0089932)<0.000001); assert.ok(Math.abs(next.lng)<1e-10); const east=destination(p,90,1000);assert.ok(Math.abs(east.lng-0.0089932)<0.000001);assert.ok(Math.abs(east.lat)<1e-10);});
test('sun is high near Philippine midday and below horizon near midnight',()=>{const p={lat:10.15,lng:118.75};assert.ok(solarPosition(new Date('2026-03-20T12:00:00+08:00'),p).elevation>75);assert.ok(solarPosition(new Date('2026-03-20T00:00:00+08:00'),p).elevation<0);});
test('screening distinguishes unknown from threshold',()=>{assert.equal(screening(null,5),'Elevation unavailable');assert.match(screening(2,5),/Below/);assert.match(screening(10,5),/Above/);});

test('road projection refuses distant and unknown roads',()=>{const p={lat:10,lng:119};const line=[[119.00002,9.999],[119.00002,10.001]]; const near=constrainRoad(p,[line],4);assert.ok(near&&Math.abs(near.lng-119.00002)<1e-9);assert.equal(constrainRoad(p,[line],1),null);assert.equal(constrainRoad(p,[],100),null);});
