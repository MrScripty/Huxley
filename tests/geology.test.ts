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
