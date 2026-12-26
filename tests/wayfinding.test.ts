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
import {GroundObstacleIndex,loadedGroundObstacles,mapGroundStep} from '../src/wayfinding.ts';
import type {Map as GLMap} from 'maplibre-gl';
const square=(x:number,y:number,w:number,kind:GroundObstacle['kind']='building'):GroundObstacle=>({kind,geometry:{type:'Polygon',coordinates:[[[x,y],[x+w,y],[x+w,y+w],[x,y+w],[x,y]]]}});
test('indexed broad phase is equivalent to original exact scan for boundaries, large water and ordered overlaps',()=>{
 const small=square(0,0,.0003),large=square(-.02,-.02,.05,'water'),nested=square(0,0,.0003,'water');
 const data=[small,nested,large,building];const index=new GroundObstacleIndex(data);
 for(const [a,b] of [[[-.0003,.0003],[.0003,.0003]],[[0,0],[0,0]],[[.0001,.0001],[.0004,.0004]],[[1.4,1.4],[1.6,1.6]],[[-.1,0],[.1,0]]]){
  const from={lng:a[0],lat:a[1]},to={lng:b[0],lat:b[1]};assert.equal(index.blocked(from,to),segmentBlocked(from,to,data));
 }
 assert.equal(index.blocked({lng:0,lat:0},{lng:0,lat:0}),'building');
 assert.equal(new GroundObstacleIndex([nested,small]).blocked({lng:0,lat:0},{lng:0,lat:0}),'water');
});
test('seeded mixed polygons, grouped multipolygons, holes and randomized rays match original exact scanner',()=>{
 let seed=728341;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const data:GroundObstacle[]=[];
 for(let i=0;i<250;i++){
  const p=square(rand()*.02,rand()*.02,.0001+rand()*.002,i%5===0?'water':'building');
  if(i%7===0){const ring=(p.geometry as any).coordinates[0],x=ring[0][0],y=ring[0][1],w=ring[1][0]-x;ring&&((p.geometry as any).coordinates.push([[x+w*.2,y+w*.2],[x+w*.8,y+w*.2],[x+w*.8,y+w*.8],[x+w*.2,y+w*.8],[x+w*.2,y+w*.2]]));}
  if(i%11===0){p.geometry={type:'MultiPolygon',coordinates:[(p.geometry as any).coordinates,(square(-.005-rand()*.003,-.005-rand()*.003,.0004).geometry as any).coordinates]};}
  data.push(p);
 }
 const index=new GroundObstacleIndex(data);
 for(let i=0;i<2500;i++){
  const from={lng:rand()*.022-.001,lat:rand()*.022-.001},to=i%5===0?{lng:rand()*.022-.001,lat:rand()*.022-.001}:{lng:from.lng+(rand()-.5)*.0003,lat:from.lat+(rand()-.5)*.0003};
  assert.equal(index.blocked(from,to),segmentBlocked(from,to,data),`ray ${i}`);
 }
});
test('source-bound index never reuses unknown/changed coverage and avoids repeated extraction',()=>{
 let queries=0,sourceLoaded=true,source:any={},geometry=square(0,0,.001),stylePresent=true,center={lng:0,lat:0},zoom=18,bearing=0,pitch=42,extent=.01;
 const callbacks=new Map<string,(e:any)=>void>();
 const map={getStyle:()=>({layers:stylePresent?[{type:'fill','source-layer':'building',source:'openmaptiles'},{type:'fill','source-layer':'water',source:'openmaptiles'}]:[]}),getSource:()=>source,isSourceLoaded:()=>sourceLoaded,getCenter:()=>center,getZoom:()=>zoom,getBearing:()=>bearing,getPitch:()=>pitch,getBounds:()=>({getWest:()=>-extent,getSouth:()=>-extent,getEast:()=>extent,getNorth:()=>extent}),querySourceFeatures:(_:string,q:{sourceLayer:string})=>{queries++;return q.sourceLayer==='building'?[geometry]:[];},on:(e:string,cb:(e:any)=>void)=>callbacks.set(e,cb)} as unknown as GLMap;
 const first=loadedGroundObstacles(map,0);assert.ok(first);assert.equal(queries,2);
 for(let i=1;i<50;i++)assert.equal(loadedGroundObstacles(map,i),first);
 assert.equal(queries,2);callbacks.get('sourcedata')!({sourceId:'atlas-dem',sourceDataType:'content'});assert.equal(loadedGroundObstacles(map,51),first);
 callbacks.get('sourcedata')!({sourceId:'openmaptiles',sourceDataType:'visibility'});assert.equal(loadedGroundObstacles(map,52),first);
 geometry=square(.1,.1,.01);callbacks.get('sourcedata')!({sourceId:'openmaptiles',sourceDataType:'content'});const second=loadedGroundObstacles(map,53);assert.notEqual(second,first);assert.equal(second?.blocked({lng:0,lat:0},{lng:0,lat:0}),null);
 assert.equal(queries,4);sourceLoaded=false;assert.equal(loadedGroundObstacles(map,54),null);assert.equal(mapGroundStep(map,{lng:0,lat:0},{lng:0,lat:0}).status,'unknown');
 sourceLoaded=true;let current=loadedGroundObstacles(map,55);assert.notEqual(current,second);assert.equal(queries,6);
 callbacks.get('sourcedataloading')!({sourceId:'openmaptiles'});assert.notEqual(loadedGroundObstacles(map,56),current);assert.equal(queries,8);
 source={};callbacks.get('styledata')!({});current=loadedGroundObstacles(map,57);assert.equal(queries,10);
 bearing=5;assert.notEqual(loadedGroundObstacles(map,58),current);current=loadedGroundObstacles(map,59);assert.equal(queries,12);
 pitch=45;assert.notEqual(loadedGroundObstacles(map,60),current);assert.equal(queries,14);
 extent=.02;callbacks.get('resize')!({});loadedGroundObstacles(map,61);assert.equal(queries,16);
 center={lng:.001,lat:0};loadedGroundObstacles(map,62);assert.equal(queries,18);
 zoom=19;loadedGroundObstacles(map,63);assert.equal(queries,20);
 loadedGroundObstacles(map,2000);assert.equal(queries,22);
 stylePresent=false;assert.equal(loadedGroundObstacles(map,2010),null);
});
test('continuous one-ray walking keeps old 100ms extraction cadence without constructing a grid each pose',()=>{
 let queries=0,position={lng:0,lat:0},clock=1000;const source={};
 const original=Date.now;Date.now=()=>clock;
 try{
  const map={getStyle:()=>({layers:[{type:'fill','source-layer':'building',source:'openmaptiles'},{type:'fill','source-layer':'water',source:'openmaptiles'}]}),getSource:()=>source,isSourceLoaded:()=>true,getCenter:()=>position,getZoom:()=>18,getBearing:()=>0,getPitch:()=>82,querySourceFeatures:()=>{queries++;return [];},on:()=>{}} as unknown as GLMap;
  for(let i=0;i<60;i++){
   position={lng:0,lat:i*.000001};clock=1000+i*16;
   assert.equal(mapGroundStep(map,position,{lng:0,lat:position.lat+.000001}).status,'clear');
  }
  // Baseline's 100ms TTL refreshes at frame 0,7,14,...56, two queries each.
  assert.equal(queries,18);
 }finally{Date.now=original;}
});
