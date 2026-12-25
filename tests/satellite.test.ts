import assert from 'node:assert/strict';
import test from 'node:test';
import {defaultSatelliteDate,satelliteTiles,satelliteDetails} from '../src/satellite.ts';
test('NASA date pinned to verified historical observation, not current time',()=>{
 assert.equal(defaultSatelliteDate,'2024-12-17');
 assert.match(satelliteTiles(defaultSatelliteDate)[0],/2024-12-17\/GoogleMapsCompatible_Level9\/\{z\}\/\{y\}\/\{x\}/);
 assert.match(satelliteDetails.notice,/not a current street-level/);
});
test('reject invalid calendar dates and injection',()=>{
 for(const date of ['2024-2-01','2024-02-31','1999-01-01','9999-01-01','../2024-12-17'])assert.throws(()=>satelliteTiles(date));
 assert.ok(satelliteTiles('2024-02-29').length===1);
});

test('invalid replacement hides previous dated imagery; valid retry explicitly reports date',async()=>{
 const {installSatellite,SATELLITE_ID}=await import('../src/satellite.ts');
 let source:any,layer:any,visible='none',status='',handler:((e:unknown)=>void)|undefined;
 const map={getSource:()=>source,getLayer:()=>layer,getStyle:()=>({layers:[]}),addSource:(_id:string,s:any)=>{source={...s,setTiles:(tiles:string[])=>{source.tiles=tiles}}},addLayer:(_l:any)=>{layer={};visible='visible'},removeLayer:()=>{layer=undefined;visible='none'},removeSource:()=>{source=undefined},setLayoutProperty:(_id:string,_key:string,value:string)=>{visible=value},on:(_event:string,fn:typeof handler)=>{handler=fn}};
 const update=installSatellite(map as any,text=>status=text);
 update(true,'2024-12-17');assert.equal(visible,'visible');assert.match(status,/Requested observation 2024-12-17/);
 assert.throws(()=>update(true,'2024-02-31'));assert.equal(visible,'none');assert.match(status,/not displayed/);
 handler?.({sourceId:SATELLITE_ID});assert.match(status,/not displayed/);
 update(true,'2024-12-18');assert.equal(visible,'visible');assert.match(source.tiles[0],/2024-12-18/);assert.match(status,/Requested observation 2024-12-18/);
 handler?.({sourceId:'different'});assert.match(status,/Requested observation/);
 handler?.({sourceId:SATELLITE_ID});assert.match(status,/coverage may be incomplete/);
 update(false);assert.equal(visible,'none');assert.match(status,/layer off/);
});
