import {test} from 'node:test'
import assert from 'node:assert/strict'
import {feedUrl,decode,snapshotStatus,requestFeed} from '../src/live-feeds.ts'
const p={lat:9.7,lng:118.8}, t=new Date('2026-12-25T22:20:00Z')
const fixture={latitude:9.75,longitude:118.75,utc_offset_seconds:0,current:{time:'2026-12-25T22:15',wave_height:1.2,wave_direction:null},current_units:{wave_height:'m',wave_direction:'°'}}
test('URL contains no token and distinguishes marine weather',()=>{assert.equal(feedUrl('marine',p).hostname,'marine-api.open-meteo.com');assert.equal(feedUrl('weather',p).searchParams.get('timezone'),'GMT');assert.throws(()=>feedUrl('marine',{lat:NaN,lng:0}));})
test('zero differs from unknown and interval age uses UTC valid time',()=>{const r=decode('marine',p,fixture,t);assert.equal(r.readings[0].value,1.2);assert.equal(r.readings[1].value,null);assert.equal(snapshotStatus(r,t.getTime()),'current interval');assert.equal(snapshotStatus(r,t.getTime()+3*3600000),'stale interval');assert.deepEqual(r.grid,{lat:9.75,lng:118.75});assert.equal(decode('marine',p,{...fixture,current:{...fixture.current,wave_height:0}},t).readings[0].value,0)})
test('malformed, timezone and no coverage responses fail explicitly',()=>{assert.throws(()=>decode('marine',p,{...fixture,utc_offset_seconds:3600},t));assert.throws(()=>decode('marine',p,{...fixture,current:{time:fixture.current.time}},t));assert.throws(()=>decode('marine',p,null,t));})
test('provider HTTP failures and validated results',async()=>{const ctrl=new AbortController();await assert.rejects(requestFeed('marine',p,ctrl.signal,async()=>new Response('',{status:429})),/429/);const r=await requestFeed('marine',p,ctrl.signal,async()=>Response.json(fixture));assert.equal(r.validAt,'2026-12-25T22:15:00.000Z')})
