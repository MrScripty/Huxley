import assert from 'node:assert/strict'
import test from 'node:test'
import {palecoAreaReliability,palecoAreaReliabilitySource,palecoCategories,palecoMetrics,palecoReliabilityForArea,palecoScopeNote,palecoMetricNote} from '../src/paleco-reliability.ts'
test('PALECO 2025 area table preserves all 45 source values and original ordering',()=>{
 assert.equal(palecoAreaReliabilitySource.year,2025)
 assert.match(palecoAreaReliabilitySource.url,/#page=26$/)
 assert.match(palecoAreaReliabilitySource.unitReference,/#page=14$/)
 assert.deepEqual(palecoCategories,['All others','Scheduled','Power supplier'])
 assert.deepEqual(palecoMetrics,['SAIFI','SAIDI','MAIFI'])
 assert.deepEqual(palecoAreaReliability.map(r=>r.indices),[
  [[3.71,290.76,16.04],[4.84,1017.23,31.79],[18.87,2078.68,0.62]],
  [[4.58,359.46,21.13],[1.83,274.26,0.05],[5.96,1162.18,0.09]],
  [[3.81,294.58,12.64],[0.92,312.72,0],[3.50,578.82,0.02]],
  [[0.87,76.14,2.96],[0.17,34.11,0],[1.42,390.71,0]],
  [[0.95,112.56,1.81],[0.12,31.87,0],[1.47,460.86,0]]
 ])
})
test('combined reporting areas are not decomposed or summed and unlisted places stay unknown',()=>{
 assert.deepEqual(palecoAreaReliability.map(r=>r.area),['Puerto Princesa City','Aborlan – Narra – Quezon','Brooke’s Point – Bataraza – Sofronio Española','Roxas','Taytay'])
 for(const name of ['Aborlan','Narra','Quezon','Brooke’s Point','Bataraza','Sofronio Española','Coron','Total','Palawan'])assert.equal(palecoReliabilityForArea(name),null)
 assert.equal(palecoReliabilityForArea('Aborlan – Narra – Quezon')?.indices[0][0],4.58)
 assert.match(palecoScopeNote,/not all of Palawan/)
 assert.match(palecoScopeNote,/unknown/)
 assert.match(palecoScopeNote,/No sums/)
 assert.match(palecoScopeNote,/not live uptime/)
 assert.match(palecoMetricNote,/omits the SAIDI unit/)
 assert.match(palecoMetricNote,/without conversion/)
})
