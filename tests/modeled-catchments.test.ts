import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {parseModeledCatchments,selectModeledCatchment} from '../src/modeled-catchments-data.ts';
const bytes=readFileSync(new URL('../public/data/philippines-2023-palawan-catchments.geojson',import.meta.url));
const receipt=JSON.parse(readFileSync(new URL('../docs/palawan-catchments-receipt.json',import.meta.url),'utf8'));
const data=parseModeledCatchments(JSON.parse(bytes.toString('utf8')));
test('exact licensed subset carries three complete source basin records and source metrics',()=>{
 assert.equal(createHash('sha256').update(bytes).digest('hex'),receipt.outputSHA256);
 assert.equal(receipt.sourceFeatures,128);
 assert.equal(receipt.inputDEM,'2013 airborne IfSAR, 5 m source resampled bilinearly to 10 m; D8; 1 km² modeled channel threshold');
 assert.deepEqual(data.features.map(f=>[f.properties.New_Name,f.properties.Catch_area,f.properties.Drainage_D,f.properties.Max_s_ord]),[['Rizal',362.11,.765,5],['Ilian',343.945,.804,4],['Roxas',282.941,.846,4]]);
 assert.equal(data.features[2].geometry.type,'MultiPolygon');
 assert.ok(receipt.selectedFeatures.every((r:{displayPlanarAreaRelativeDifference:number})=>r.displayPlanarAreaRelativeDifference<.004));
 for(const f of data.features){const [lng,lat]=f.properties.example;const hit=selectModeledCatchment(data,{lng,lat});assert.equal(hit.state,'selected');if(hit.state==='selected')assert.equal(hit.feature.id,f.id);}
});
test('uncovered coast/city/outside remains unknown, generalized boundaries are uncertain',()=>{
 assert.equal(selectModeledCatchment(data,{lng:118.7384,lat:9.7392}).state,'uncovered');
 assert.equal(selectModeledCatchment(data,{lng:117,lat:10}).state,'uncovered');
 assert.equal(selectModeledCatchment(data,{lng:NaN,lat:10}).state,'uncovered');
 const geometry=data.features[0].geometry;
 const [lng,lat]=geometry.type==='Polygon'?geometry.coordinates[0][0]:geometry.coordinates[0][0][0];
 assert.equal(selectModeledCatchment(data,{lng,lat}).state,'ambiguous');
});
test('duplicate IDs and malformed source data are rejected',()=>{
 const malformed=structuredClone(data);malformed.features[1]=structuredClone(malformed.features[0]);
 assert.throws(()=>parseModeledCatchments(malformed),/Invalid model/);
 const invalid=structuredClone(data);invalid.features[0].properties.Catch_area=0;
 assert.throws(()=>parseModeledCatchments(invalid),/Invalid model/);
});
