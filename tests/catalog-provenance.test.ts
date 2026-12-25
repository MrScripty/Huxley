import assert from 'node:assert/strict'
import {test} from 'node:test'
import {sources} from '../src/catalog.ts'
test('catalog distinguishes dataset publishers and scopes',()=>{
 const find=(name:string)=>sources.find(s=>s.name===name)
 assert.match(find('Geological surface units')?.url??'',/^https:\/\/pubs\.usgs\.gov\//)
 assert.match(find('Mapped conservation areas')?.url??'',/openstreetmap/)
 assert.equal(find('Power connection statistics')?.status,'dated dataset')
 assert.equal(find('Utility infrastructure & reliability')?.status,'unavailable')
 assert.equal(find('Historical air passenger movements')?.status,'dated dataset')
 assert.equal(find('Live vessel tracking')?.status,'unavailable')
 assert.equal(find('Public weather and scenic imagery')?.status,'reference')
 assert.equal(find('Integrated authorized live imagery')?.status,'unavailable')
})
test('catalog entries have unique titles and valid secure links',()=>{assert.equal(new Set(sources.map(x=>x.name)).size,sources.length);for(const item of sources){if(item.url)assert.equal(new URL(item.url).protocol,'https:')}})
