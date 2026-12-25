import test from 'node:test';
import assert from 'node:assert/strict';
import {classifyPoi,summarizePois,type PoiFeature} from '../src/poi-sample.ts';
const bounds={west:118,south:9,east:119,north:10};
const feature=(name:string,cls:string,sub:string,coordinates:[number,number]=[118.7,9.7],id?:number):PoiFeature=>({id,sourceLayer:'poi',geometry:{type:'Point',coordinates},properties:{name,class:cls,subclass:sub}});
test('classified public business and social categories only',()=>{
 assert.equal(classifyPoi({class:'shop',subclass:'supermarket'}),'Retail & shops');
 assert.equal(classifyPoi({class:'school',subclass:'kindergarten'}),'Education');
 assert.equal(classifyPoi({class:'hospital',subclass:'clinic'}),'Health');
 assert.equal(classifyPoi({class:'lodging',subclass:'hotel'}),'Accommodation');
 assert.equal(classifyPoi({class:'cafe',subclass:'restaurant'}),'Food & drink');
 assert.equal(classifyPoi({class:'office',subclass:'military'}),null);
 assert.equal(classifyPoi({class:'office',subclass:'unknown_private_office'}),null);
 assert.equal(classifyPoi({class:'power',subclass:'substation'}),null);
 assert.equal(classifyPoi({class:'social_facility',subclass:'shelter'}),null);
});
test('deduplicates tile copies even if IDs differ; does not collapse separate locations',()=>{
 const a=feature('Bakery','shop','bakery',[118.7,9.7],1);
 const b=feature('Bakery','shop','bakery',[118.700001,9.700001],2);
 const c=feature('Bakery','shop','bakery',[118.71,9.71],1);
 const s=summarizePois([a,b,c],bounds,14);
 assert.equal(s.records.length,2);
 assert.equal(s.counts['Retail & shops'],2);
 assert.equal(s.complete,false);
});
test('filters out non-POI layers, out-of-view, bad geometry and protected categories',()=>{
 const s=summarizePois([feature('Cafe','cafe','cafe'),feature('School','school','school',[118.5,9.5]),feature('Outside','shop','shop',[119.5,9.6]),feature('Shelter','social_facility','shelter'),{...feature('fake','shop','shop'),sourceLayer:'place'},{...feature('bad','shop','shop'),geometry:{type:'Polygon',coordinates:[]}}],bounds,16,c=>c[0]>118.6);
 assert.equal(s.records.length,1);
 assert.equal(s.records[0].name,'Cafe');
 assert.equal(s.counts['Education'],0);
 assert.deepEqual(s.bounds,bounds);
 assert.equal(s.zoom,16);
});
test('empty and anonymous samples stay partial without invented place names',()=>{
 const empty=summarizePois([],bounds,12);
 assert.equal(empty.complete,false);
 assert.equal(empty.records.length,0);
 const a=feature('','shop','bakery');
 const s=summarizePois([a],bounds,16);
 assert.equal(s.records[0].name,null);
 assert.equal(s.counts['Retail & shops'],1);
});
