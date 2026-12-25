import assert from 'node:assert/strict';
import test from 'node:test';
import {buildRoadGraph,anchorRoad,advanceRoad} from '../src/road-network.ts';
test('follows shared vertices around a mapped turn while never jumping to parallel road',()=>{
 const graph=buildRoadGraph([{coordinates:[[0,0],[.001,0],[.002,0]]},{coordinates:[[.001,0],[.001,.001]]},{coordinates:[[0,.00003],[.002,.00003]]}]);
 const s=anchorRoad(graph,{lng:.0005,lat:0},10)!;const east=advanceRoad(graph,s,90,55.5975)!;
 assert.ok(Math.abs(east.point.lng-.001)<1e-6);const north=advanceRoad(graph,east,0,30)!;
 assert.ok(Math.abs(north.point.lng-.001)<1e-6);assert.ok(north.point.lat>.0001);
});
test('physical crossing without shared vertex, and grade-separated vertex, are not junctions',()=>{
 const graph=buildRoadGraph([{coordinates:[[0,0],[.001,0]]},{coordinates:[[.0005,-.001],[.0005,.001]]},{coordinates:[[.001,0],[.001,.001]],grade:'bridge'}]);
 const s=anchorRoad(graph,{lng:.00099,lat:0},10)!;
 assert.equal(advanceRoad(graph,s,90,20),null);
});
test('duplicates are deduplicated and missing continuity is not resnapped',()=>{
 const lines=[{coordinates:[[0,0],[.001,0]]}];const graph=buildRoadGraph([...lines,...lines]);assert.equal(graph.edges.length,1);
 const s=anchorRoad(graph,{lng:.0005,lat:0},10)!;
 assert.equal(advanceRoad(buildRoadGraph([{coordinates:[[0,.00001],[.001,.00001]]}]),s,90,2),null);
});
