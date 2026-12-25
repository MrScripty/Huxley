import assert from 'node:assert/strict';import test from 'node:test';
import {sameLocation,scenarioLabel} from '../src/hydrology/scenario.ts';
import {runoffVolumeM3} from '../src/hydrology/catchment.ts';
import {climateNormals} from '../src/climate/normals.ts';
test('different selected geography cannot identify the previous mosaic',()=>{
 assert.ok(sameLocation({lat:9.7,lng:118.7},{lat:9.7,lng:118.7}));
 assert.equal(sameLocation({lat:9.7,lng:118.7},{lat:9.71,lng:118.7}),false);
});
test('station scenario labels retain station, period and month and distinguish hypothetical',()=>{
 const label=scenarioLabel('normal','Coron','Jul');assert.ok(label.includes('1991–2020'));assert.ok(label.includes('illustrative, not an event'));
 assert.equal(scenarioLabel('hypothetical'),'User-entered hypothetical precipitation');
 assert.throws(()=>scenarioLabel('normal','Coron'));
 const rain=climateNormals[1].rainMm[6];assert.equal(rain,521.5);assert.equal(runoffVolumeM3(1000,rain,.5),260.75);
});
