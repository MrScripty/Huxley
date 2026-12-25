import assert from 'node:assert/strict';
import test from 'node:test';
import {groundStep,segmentBlocked,type GroundObstacle} from '../src/wayfinding.ts';
const building:GroundObstacle={kind:'building',geometry:{type:'Polygon',coordinates:[[[1,1],[2,1],[2,2],[1,2],[1,1]],[[1.3,1.3],[1.7,1.3],[1.7,1.7],[1.3,1.7],[1.3,1.3]]]}};
test('building crossing and ending inside are blocked even when both endpoints are outside',()=>{
 assert.equal(segmentBlocked({lng:0,lat:1.5},{lng:3,lat:1.5},[building]),'building');
 assert.equal(segmentBlocked({lng:0,lat:1.1},{lng:1.1,lat:1.1},[building]),'building');
 assert.equal(segmentBlocked({lng:0,lat:0},{lng:3,lat:0},[building]),null);
});
test('courtyard hole is not a solid footprint',()=>{
 assert.equal(segmentBlocked({lng:1.4,lat:1.4},{lng:1.6,lat:1.6},[building]),null);
});
test('unknown coverage and exit from initially overlapping footprint',()=>{
 assert.equal(groundStep({lng:0,lat:0},{lng:3,lat:0},[],false).status,'unknown');
 assert.equal(segmentBlocked({lng:1.1,lat:1.1},{lng:0,lat:1.1},[building]),null);
 assert.equal(groundStep({lng:3,lat:1.1},{lng:1.1,lat:1.1},[{...building,kind:'water'}],true).status,'blocked');
});
