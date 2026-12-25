import assert from 'node:assert/strict';
import test from 'node:test';
import {parseGeologyPoint,geologyQueryUrl,geologyLabel} from '../src/geology/usgs.ts';
test('parse verified Puerto Princesa response, preserve original source codes and unknowns',()=>{
 const r=parseGeologyPoint({type:'FeatureCollection',features:[{type:'Feature',geometry:null,properties:{TYPE:' ',GLG:'NQ',GEN_GLG:'Cz'}}]});
 assert.deepEqual(r,[{generalAgeCode:'Cz',originalMapCode:'NQ',rockCode:'',description:'Cenozoic'}]);
 assert.equal(geologyLabel('oth'),'Geology not shown');assert.deepEqual(parseGeologyPoint({type:'FeatureCollection',features:[]}),[]);
 assert.throws(()=>parseGeologyPoint({error:{message:'Forbidden'}}));
});
test('queries exact selected coordinates and refuses out-of-region or invalid points',()=>{
 const u=geologyQueryUrl({lng:118.7384,lat:9.7392});assert.equal(u.searchParams.get('geometry'),'118.7384,9.7392');assert.equal(u.searchParams.get('returnGeometry'),'false');
 assert.throws(()=>geologyQueryUrl({lng:NaN,lat:9}));assert.throws(()=>geologyQueryUrl({lng:0,lat:9}));
});
test('regional query is bounded and simplification is explicit',async()=>{
 const {geologyOverlayUrl}=await import('../src/geology/usgs.ts');
 const u=geologyOverlayUrl();assert.equal(u.searchParams.get('geometry'),'116.5,7.5,121,12.8');assert.equal(u.searchParams.get('returnGeometry'),'true');assert.equal(u.searchParams.get('maxAllowableOffset'),'0.002');
});

test('point changes clear old and late geology results, and retry reads exact new point',async()=>{
 const {geologyProbe}=await import('../src/geology/usgs.ts');
 let point={lng:118.7,lat:9.7};let output='';
 const requests:{point:typeof point;signal:AbortSignal;finish:()=>void}[]=[];
 const loader=(p:typeof point,signal:AbortSignal)=>new Promise<{point:typeof point;units:[];retrievedAt:string}>(resolve=>{
  requests.push({point:p,signal,finish:()=>resolve({point:p,units:[],retrievedAt:'2026-12-25T00:00:00Z'})})
 });
 const probe=geologyProbe(()=>point,t=>output=t,loader);
 const prior=probe.inspect();point={lng:119.3,lat:11.2};probe.pointChanged();
 assert.equal(requests[0].signal.aborted,true);
 assert.match(output,/point changed/i);
 const newRequest=probe.inspect();requests[0].finish();await prior;
 assert.match(output,/11\.2000, 119\.3000/);
 assert.match(output,/Requesting/);
 requests[1].finish();await newRequest;
 assert.match(output,/unknown coverage/);
 probe.pointChanged();assert.match(output,/unknown coverage/);
 point={lng:118.8,lat:10};probe.pointChanged();assert.match(output,/point changed/i);
 probe.dispose();
})
test('late geology failure or success without a point-change callback is refused',async()=>{
 const {geologyProbe}=await import('../src/geology/usgs.ts');
 let point={lng:118.7,lat:9.7};let output='';let resolve!:()=>void;
 const probe=geologyProbe(()=>point,t=>output=t,p=>new Promise(done=>{resolve=()=>done({point:p,units:[],retrievedAt:'2026-12-25T00:00:00Z'})}));
 const pending=probe.inspect();point={lng:119,lat:11};resolve();await pending;
 assert.match(output,/point changed/i);assert.doesNotMatch(output,/unknown coverage/);
 probe.dispose();
});
