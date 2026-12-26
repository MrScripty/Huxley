import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {parseHeightAlternatives,historicalBuildingLayer,installHistoricalHeightMode,describeHistoricalHeight,alternateLayer} from '../src/building-height-alternate.ts';
import {validateStyleMin} from '@maplibre/maplibre-gl-style-spec';
const data=JSON.parse(fs.readFileSync(new URL('../public/data/ppc-building-height-alternatives.geojson',import.meta.url),'utf8'));
test('actual 342 qualified historical footprints preserve both heights and evidence',()=>{
 const c=parseHeightAlternatives(data);
 assert.equal(c.features.length,342);assert.equal(data.metadata.counts.inside,1380);
 assert.ok(c.features.every(f=>f.properties.validCells>=3&&f.properties.validCells/f.properties.totalCells>=.6));
 assert.ok(c.features.some(f=>Math.abs(f.properties.estimate-f.properties.providerHeight)>=1));
 assert.match(describeHistoricalHeight(c.features[0].properties),/model height.*provider rendering height.*not surveyed/);
 assert.throws(()=>parseHeightAlternatives({...data,features:[...data.features,data.features[0]]}));
 assert.deepEqual(validateStyleMin({version:8,sources:{[historicalBuildingLayer().source]:{type:'geojson',data:c}},layers:[historicalBuildingLayer()]}),[]);
});
test('comparison never duplicates provider volumes, disables safely and restores outside pilot',async()=>{
 const layers=new Map(),sources=new Map(),normal=[],writes=[],events=new Map(),messages=[];let center={lng:118.7384,lat:9.7392},exits=0;
 const m={getLayer:id=>layers.get(id),getSource:id=>sources.get(id),getStyle:()=>({layers:[]}),addSource:(id,v)=>sources.set(id,v),addLayer:l=>layers.set(l.id,l),removeLayer:id=>layers.delete(id),removeSource:id=>sources.delete(id),setLayoutProperty:(id,key,v)=>writes.push([id,key,v]),getZoom:()=>16,getCenter:()=>center,on:(k,v)=>events.set(k,v)};
 const mode=installHistoricalHeightMode(m,v=>normal.push(v),s=>messages.push(s),async()=>data,()=>exits++);
 await mode.setMode(true);assert.equal(normal.at(-1),false);assert.ok(layers.has(alternateLayer));
 mode.visibility(false);assert.equal(writes.at(-1)[2],'none');assert.match(messages.at(-1),/comparison active.*3D buildings are hidden/);
 mode.visibility(true);assert.equal(writes.at(-1)[2],'visible');assert.match(messages.at(-1),/342 of 1380 candidate footprints qualified/);
 center={lng:119,lat:9.7};events.get('moveend')();assert.equal(layers.size,0);assert.equal(normal.at(-1),true);assert.equal(exits,1);
 await mode.setMode(true);assert.equal(normal.at(-1),true);assert.equal(layers.size,0);
 center={lng:118.7384,lat:9.7392};let finish;const late=installHistoricalHeightMode(m,v=>normal.push(v),()=>{},()=>new Promise(r=>finish=r));
 const pending=late.setMode(true);await late.setMode(false);finish(data);await pending;assert.equal(layers.size,0);
 const failed=installHistoricalHeightMode(m,v=>normal.push(v),s=>messages.push(s),async()=>{throw Error('fetch failed')},()=>exits++);const before=exits;await failed.setMode(true);assert.equal(exits,before+1);assert.equal(normal.at(-1),true);assert.match(messages.at(-1),/unavailable; provider heights restored/);
});
