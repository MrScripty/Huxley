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
import type {Map as GLMap} from 'maplibre-gl';
import {loadedRoadGraph} from '../src/road-network.ts';
test('continuous motion reuses road graph until road tiles, travel distance, zoom or timeout invalidate',()=>{
 let queries=0,loaded=true,zoom=18,center={lng:118,lat:10};
 const events=new Map<string,(e:any)=>void>();const source={};
 const map={getSource:()=>source,isSourceLoaded:()=>loaded,getCenter:()=>center,getZoom:()=>zoom,
  querySourceFeatures:()=>{queries++;return [{properties:{class:'minor'},geometry:{type:'LineString',coordinates:[[118,10],[118.1,10]]}}]},
  on:(name:string,f:(e:any)=>void)=>events.set(name,f)} as unknown as GLMap;
 const original=loadedRoadGraph(map,0);
 for(let i=1;i<=100;i++){center={lng:118+i*.000001,lat:10};assert.equal(loadedRoadGraph(map,i*10),original)}
 assert.equal(queries,1);
 events.get('sourcedata')!({sourceId:'atlas-dem',sourceDataType:'content'});assert.equal(loadedRoadGraph(map,1010),original);assert.equal(queries,1);
 events.get('sourcedata')!({sourceId:'openmaptiles',sourceDataType:'content'});assert.notEqual(loadedRoadGraph(map,1020),original);assert.equal(queries,2);
 loaded=false;assert.equal(loadedRoadGraph(map,1030),null);loaded=true;loadedRoadGraph(map,1040);assert.equal(queries,3);
 zoom=19;loadedRoadGraph(map,1050);assert.equal(queries,4);
 center={lng:118.001,lat:10};loadedRoadGraph(map,1060);assert.equal(queries,5);
 loadedRoadGraph(map,3000);assert.equal(queries,6);
});
