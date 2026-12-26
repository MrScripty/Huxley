import test from 'node:test';
import assert from 'node:assert/strict';
import {findWalkSpawn,eligibleWalkRoad,mapWalkSpawn} from '../src/walk-spawn.ts';
import type {GroundObstacle} from '../src/wayfinding.ts';
const origin={lng:118.7384,lat:9.7392};
const block:GroundObstacle={kind:'building',geometry:{type:'Polygon',coordinates:[[[118.73832,9.73928],[118.73848,9.73928],[118.73848,9.73912],[118.73832,9.73912],[118.73832,9.73928]]]}};
test('initial building overlap cannot qualify; bounded road spawn shifts subject and aligns heading',()=>{
 const result=findWalkSpawn(origin,0,[[[118.7387,9.7381],[118.7387,9.7403]]],[block]);
 assert.ok(result);assert.ok(result.distanceM>30&&result.distanceM<35);assert.ok(Math.abs(result.point.lng-118.7387)<1e-8);assert.ok(Math.abs(result.bearing)<1e-8);
});
test('screening rejects blocked corridors, no mapped road, and outside radius',()=>{
 assert.equal(findWalkSpawn(origin,0,[],[block]),null);
 assert.equal(findWalkSpawn(origin,0,[[[118.74,9.738],[118.74,9.74]]],[]),null);
 const water:GroundObstacle={kind:'water',geometry:{type:'Polygon',coordinates:[[[118.737,9.737],[118.74,9.737],[118.74,9.741],[118.737,9.741],[118.737,9.737]]]}};
 assert.equal(findWalkSpawn(origin,0,[[[118.7387,9.7381],[118.7387,9.7403]]],[water]),null);
});
test('excludes explicitly private/no-foot motorway and non-surface road',()=>{
 for(const props of [{class:'minor',access:'private'},{class:'minor',foot:'no'},{class:'motorway'},{class:'minor',brunnel:'bridge'}])assert.equal(eligibleWalkRoad(props),false);
 assert.equal(eligibleWalkRoad({class:'path'}),true);
});
test('missing obstacle and source layers never qualifies',()=>{
 const map={getStyle:()=>({layers:[]}),getSource:()=>({}),isSourceLoaded:()=>true} as unknown as Parameters<typeof mapWalkSpawn>[0];
 assert.equal(mapWalkSpawn(map,origin,0).status,'unknown');
});
