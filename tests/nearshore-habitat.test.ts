import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {nearshoreSnapshot,nearshoreNotice} from '../src/nearshore-habitat.ts';
test('historical nearshore figures exactly match official report receipt',()=>{
 const receipt=JSON.parse(readFileSync(new URL('../docs/pcsd-nearshore-summary-receipt.json',import.meta.url),'utf8'));
 for(const [key,value] of Object.entries(nearshoreSnapshot))assert.deepEqual(value,receipt[key]);
 assert.equal(nearshoreSnapshot.studyYear,2024);
 assert.equal(nearshoreSnapshot.page,96);
 assert.equal(nearshoreSnapshot.table,64);
 assert.equal(nearshoreSnapshot.sourceDate,null);
 assert.equal(nearshoreSnapshot.verticalReference,'mean sea level');
 assert.equal(nearshoreSnapshot.medianModeledElevationM,-4.8);
 assert.equal(nearshoreSnapshot.totalAreaHa,23360.6);
 assert.equal(Math.round(nearshoreSnapshot.classes.reduce((sum,c)=>sum+c.areaHa,0)*10)/10,nearshoreSnapshot.totalAreaHa);
 for(const row of nearshoreSnapshot.classes)assert.deepEqual(Object.keys(row),['id','areaHa']);
});
test('historical model scope and absent coverage or survey are not inferred',()=>{
 assert.match(nearshoreNotice,/do not measure the entire bay or legal waters/);
 assert.match(nearshoreNotice,/not surveyed depth or navigation advice/);
 assert.match(nearshoreNotice,/no raster or habitat geometry is included/);
 assert.match(nearshoreNotice,/public reuse rights are unverified/);
});
