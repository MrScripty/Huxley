import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import type {Map as GLMap} from 'maplibre-gl';
import {mainlandBounds,mainlandFallback,fitMainlandOverview,mainlandProbe} from '../src/mainland-view.ts';
const data=JSON.parse(fs.readFileSync('public/data/administrative-boundaries.geojson','utf8'));
test('mainland viewport is derived from bundled simplified principal landmass components',()=>{
 const b=mainlandBounds(data);
 for(let i=0;i<2;i++)for(let j=0;j<2;j++)assert.ok(Math.abs(b[i][j]-mainlandFallback[i][j])<.002);
 assert.ok(b[0][0]>117&&b[1][0]<120&&b[0][1]>8&&b[1][1]<12);
 assert.ok(mainlandProbe.lng>b[0][0]&&mainlandProbe.lng<b[1][0]&&mainlandProbe.lat>b[0][1]&&mainlandProbe.lat<b[1][1]);
});
test('fits same bounds with padding adapted to viewport, not fixed offshore center',()=>{
 const runs:any[]=[];let width=340;
 const fake={getCanvas:()=>({clientWidth:width,clientHeight:780}),fitBounds:(b:any,o:any)=>runs.push([b,o])} as unknown as GLMap;
 fitMainlandOverview(fake);width=1000;fitMainlandOverview(fake);
 assert.deepEqual(runs[0][0],mainlandFallback);assert.equal(runs[0][1].bearing,0);assert.equal(runs[0][1].pitch,0);assert.ok(runs[1][1].padding>runs[0][1].padding);
});
