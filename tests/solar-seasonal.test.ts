import assert from 'node:assert/strict';import test from 'node:test';
import {compareSeasonalExposure,representativeMonthDates} from '../src/solar/exposure.ts';
import {solarPosition} from '../src/geo.ts';
import {sunlightFactor,type TerrainGrid} from '../src/hazards/terrain.ts';

test('seasonal comparison samples every representative Philippine date, not a monthly total',()=>{
 const dates=representativeMonthDates(2028);assert.equal(dates.length,12);assert.equal(dates[1],'2028-02-15');assert.equal(dates[11],'2028-12-15');assert.throws(()=>representativeMonthDates(NaN));
 let calls=0;const result=compareSeasonalExposure(2028,(time,durationHours)=>{calls++;assert.equal(new Date(time.getTime()+8*3600000).getUTCDate(),15);return {durationHours,elevationDeg:20,incidence:.5,coverageComplete:false,shadowed:false};});
 assert.equal(calls,12*144);for(const row of result){assert.ok(Math.abs(row.daylightHours-24)<1e-9);assert.ok(Math.abs(row.unknownHours-24)<1e-9);assert.equal(row.beamEquivalentHours,0);assert.ok(Math.abs(row.potentialBeamHoursUpper-24)<1e-9);}
});
test('flat Palawan site has longer June geometric day than December, with unit-beam not solar energy',()=>{
 const grid:TerrainGrid={width:65,height:65,cellWidthM:40,cellHeightM:40,elevationM:new Float64Array(65*65)};
 const result=compareSeasonalExposure(2026,(time,durationHours)=>{const sun=solarPosition(time,{lng:118.85,lat:10.05}),f=sunlightFactor(grid,{row:32,col:32},sun,1000);return {durationHours,elevationDeg:sun.elevation,incidence:f.factor,coverageComplete:f.coverageComplete,shadowed:f.reason==='terrain-shadow'};});
 assert.ok(result[5].daylightHours>result[11].daylightHours);for(const row of result){assert.ok(row.daylightHours>11&&row.daylightHours<13);assert.equal(row.blockedHours,0);assert.equal(row.unknownHours,0);assert.ok(row.beamEquivalentHours>0&&row.beamEquivalentHours<row.daylightHours);}
});
