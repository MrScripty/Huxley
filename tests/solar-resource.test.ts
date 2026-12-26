import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {parseSolarResource,solarResourceAt,selectedResourceMonth,months} from '../src/solar/resource-data.ts';
const bytes=readFileSync(new URL('../public/data/nasa-power-palawan-2001-2025.json',import.meta.url));
const receipt=JSON.parse(readFileSync(new URL('../docs/nasa-power-palawan-receipt.json',import.meta.url),'utf8'));
const source=JSON.parse(bytes.toString('utf8')),cells=parseSolarResource(source);
test('actual native-cell NASA POWER response preserves source years, unit, and annual mean daily',()=>{
 assert.equal(createHash('sha256').update(bytes).digest('hex'),receipt.sourceResponseSHA256);
 assert.equal(bytes.length,7984);assert.equal(cells.length,25);
 assert.equal(cells.flatMap(c=>Object.values(c.energy)).filter(x=>x!==null).length,325);
 const ppc=solarResourceAt(cells,{lng:118.7384,lat:9.7392})!;
 assert.deepEqual([ppc.lng,ppc.lat,ppc.energy.APR,ppc.energy.JUL,ppc.energy.ANN],[118.5,9.5,6.1198,4.5991,5.0028]);
 const elnido=solarResourceAt(cells,{lng:119.3913,lat:11.1795})!;
 assert.deepEqual([elnido.lng,elnido.lat,elnido.energy.APR,elnido.energy.JUL,elnido.energy.ANN],[119.5,11.5,6.696,4.4676,5.2255]);
 assert.equal(months.length,12);
});
test('half-open native cells, no interpolation and no extrapolation outside',()=>{
 const a=solarResourceAt(cells,{lng:119.00001,lat:9.9999}),b=solarResourceAt(cells,{lng:119.85,lat:9.4});
 assert.deepEqual(a,b);assert.equal(a?.lng,119.5);assert.equal(a?.lat,9.5);
 assert.equal(solarResourceAt(cells,{lng:119,lat:10})?.lat,10.5);
 assert.equal(solarResourceAt(cells,{lng:116,lat:8})?.lng,116.5);
 for(const p of [{lng:121,lat:9},{lng:119,lat:13},{lng:115.999,lat:9},{lng:119,lat:7.999},{lng:NaN,lat:9}])assert.equal(solarResourceAt(cells,p),null);
});
test('missing values stay unavailable and malformed metadata cannot silently substitute units',()=>{
 const missing=structuredClone(source);missing.features[0].properties.parameter.ALLSKY_SFC_SW_DWN.JAN=-999;
 assert.equal(parseSolarResource(missing)[0].energy.JAN,null);
 const bad=structuredClone(source);bad.parameters.ALLSKY_SFC_SW_DWN.units='W/m²';
 assert.throws(()=>parseSolarResource(bad),/metadata/);
 const duplicate=structuredClone(source);duplicate.features[1]=duplicate.features[0];
 assert.throws(()=>parseSolarResource(duplicate),/center/);
});
test('selected month follows literal Philippine input date, not local UTC conversion or year',()=>{
 assert.equal(selectedResourceMonth('2026-04-01T00:00'),'APR');
 assert.equal(selectedResourceMonth('2030-04-30T23:59'),'APR');
 assert.equal(selectedResourceMonth('2025-07-15'),'JUL');
 assert.equal(selectedResourceMonth(''),null);
});
