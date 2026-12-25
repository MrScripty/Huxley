import test from 'node:test';
import assert from 'node:assert/strict';
import {buildOpportunityReport,harvestYield,type ResourceData} from '../src/opportunity-context.ts';
const source={id:'stat',title:'Test survey',url:'https://example.com',release:'2026-01-01',locator:'Table A',attribution:'Test only',license:'CC BY'};
const fixture:ResourceData={schemaVersion:1,sources:[source],scopes:[{id:'a',label:'A',geography:'Reporting A'},{id:'b',label:'B',geography:'Reporting B'}],series:[
 {id:'palay-production',label:'Palay production',unit:'metric tons',sourceId:'stat',scopeId:'a',values:{2025:200,2024:120}},
 {id:'palay-harvested',label:'Palay harvested area',unit:'hectares',sourceId:'stat',scopeId:'a',values:{2025:100,2024:0}}
]};
test('harvest yield requires matched scope, source, units, year and positive denominator',()=>{
 assert.equal(harvestYield(fixture,'palay','2025').value,2);
 assert.equal(harvestYield(fixture,'palay','2024').value,null);
 assert.equal(harvestYield(fixture,'palay','2023').value,null);
 for(const changed of [{scopeId:'b'},{sourceId:'bad-source'},{unit:'square meters'}]){
   const d=structuredClone(fixture);
   Object.assign(d.series[1],changed);
   assert.equal(harvestYield(d,'palay','2025').value,null);
 }
});
test('report carries units, provenance and geography and leaves unsupported statistics unavailable',()=>{
 const report=buildOpportunityReport(fixture,'2025');
 const metrics=report.groups.flatMap(g=>g.metrics);
 const yieldMetric=metrics.find(m=>m.label==='Palay yield (calculated)');
 assert.equal(yieldMetric?.unit,'metric tons per harvested hectare');
 assert.equal(yieldMetric?.scope,'A');
 assert.equal(yieldMetric?.sources[0]?.id,'stat');
 assert.ok(metrics.some(m=>m.value===null));
 assert.equal(metrics.filter(m=>m.value!==null).length,2);
 assert.ok(metrics.every(m=>m.year==='2025'&&m.limitation.length>0));
});
