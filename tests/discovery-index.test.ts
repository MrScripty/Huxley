import test from 'node:test';
import assert from 'node:assert/strict';
import {extractLocalEntries,searchDiscovery,companionIndex,discoveryDestination,type DiscoveryEntry} from '../src/discovery-index.ts';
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

test('GDP discovery refuses false geography, duplicate claims and stale unit basis',()=>{
 const data={population:{asOf:'2024-07-01',areas:[{id:'palawan-province',name:'Palawan',level:'province',sourceId:'s',value:968795},{id:'puerto-princesa',name:'PPC',level:'highly-urbanized-city',sourceId:'s',value:316384},{id:'coron',name:'Coron',level:'municipality',sourceId:'s',value:69439}]},economy:{year:2027,priceBasis:'constant 2025 prices',currency:'PHP',areas:[{id:'palawan-province',gdpSourceId:'s',realGdpPhp:100},{id:'puerto-princesa',gdpSourceId:'s',realGdpPhp:100},{id:'coron',gdpSourceId:'s',realGdpPhp:100},{id:'unknown',gdpSourceId:'s',realGdpPhp:100}]},sources:[{id:'s',url:'https://example.com/official'}]};
 const result=extractLocalEntries('socioeconomic',data).filter(e=>e.id.startsWith('gdp:'));assert.deepEqual(result.map(e=>e.id),['gdp:palawan-province','gdp:puerto-princesa']);assert.ok(result.every(r=>r.period==='2027 (constant 2025 prices)'));
 data.economy.areas.push({...data.economy.areas[0]});assert.deepEqual(extractLocalEntries('socioeconomic',data).filter(e=>e.id.startsWith('gdp:')).map(e=>e.id),['gdp:puerto-princesa']);
});
test('provider record update is explicitly not geometry observation date',()=>{
 const result=extractLocalEntries('administrative-boundaries',{source:{url:'https://data.example.com'},type:'FeatureCollection',features:[{properties:{id:'coron',sourceName:'Coron',sourceUpdated:'2026-12-18',sourceValidFrom:'2025-02-13'},geometry:{type:'MultiPolygon',coordinates:[[[[118,10],[119,10],[119,11],[118,10]]]]}}]});
 assert.match(result[0].period,/record update 2026-12-18; record valid from 2025-02-13/);assert.match(result[0].detail,/not survey or geometry acquisition dates/);
});

test('search navigation only uses mounted known destinations and exact area IDs',()=>{
 const mk=(id:string,status:DiscoveryEntry['status']='local-data'):DiscoveryEntry=>({id,title:'test',status,category:'test',period:'test',scope:'test',detail:'test'});
 assert.deepEqual(discoveryDestination(mk('census:kalayaan')),{panelId:'economy',areaId:'kalayaan'});
 assert.deepEqual(discoveryDestination(mk('gdp:puerto-princesa')),{panelId:'economy',areaId:'puerto-princesa'});
 assert.deepEqual(discoveryDestination(mk('household-utilities','historical')),{panelId:'utilities'});
 assert.deepEqual(discoveryDestination(mk('resource:fish-total')),{panelId:'resources'});
 assert.equal(discoveryDestination(mk('boundary:kalayaan')),null);
 assert.equal(discoveryDestination(mk('port-statistics','unavailable')),null);
 assert.equal(discoveryDestination(mk('unknown-reference','reference')),null);
});
