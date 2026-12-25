import test from 'node:test';
import assert from 'node:assert/strict';
import {extractLocalEntries,searchDiscovery,companionIndex,type DiscoveryEntry} from '../src/discovery-index.ts';
test('search is normalized, multi-term and separately availability filtered',()=>{
 const entries:DiscoveryEntry[]=[{id:'a',title:'Sofronio Española census',category:'Population',status:'local-data',period:'2024',scope:'municipality',detail:'official census'},{id:'b',title:'Sofronio Española zoning',category:'Environment',status:'reference',period:'unknown',scope:'municipality',detail:'legal review'}];
 assert.equal(searchDiscovery(entries,'espanola CENSUS')[0].id,'a');
 assert.deepEqual(searchDiscovery(entries,'2024','reference'),[]);
 assert.equal(searchDiscovery(companionIndex,'water household').length,1);
});
test('only source-backed finite census values become local results',()=>{
 const result=extractLocalEntries('socioeconomic',{population:{asOf:'2024-07-01',areas:[{id:'a',name:'Coron',level:'municipality',sourceId:'s',value:69439},{id:'bad',name:'Unknown',level:'municipality',sourceId:'missing',value:2},{id:'invalid',name:'Ghost',level:'municipality',sourceId:'s',value:null}]},economy:{year:2025,areas:[]},sources:[{id:'s',url:'https://example.com/official'}]});
 assert.equal(result.length,1);
 assert.equal(result[0].status,'local-data');
 assert.equal(result[0].period,'2024-07-01');
 assert.equal(result[0].url,'https://example.com/official');
 assert.equal(result[0].id,'census:a');
});
test('crosswalk and polygon coverage are separate, missing data cannot be invented',()=>{
 const cross=extractLocalEntries('administrative-crosswalk',{source:{release:'2026-09-30'},administrativeUnits:[{id:'kalayaan',name:'Kalayaan',psgc10:'1705321000',level:'municipality'}]});
 assert.ok(cross[0].detail.includes('not independent proof of polygon coverage'));
 const poly=extractLocalEntries('administrative-boundaries',{source:{url:'https://data.example.com'},type:'FeatureCollection',features:[{properties:{id:'coron',sourceName:'Coron',sourceUpdated:'2026-12-18'},geometry:{type:'MultiPolygon',coordinates:[[[[118,10],[119,10],[119,11],[118,10]]]]}}]});
 assert.equal(poly[0].id,'boundary:coron');
 assert.equal(searchDiscovery(poly,'kalayaan').length,0);
 assert.throws(()=>extractLocalEntries('administrative-boundaries',{type:'FeatureCollection',features:[]}));
});
