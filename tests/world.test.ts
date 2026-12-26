import assert from 'node:assert/strict';
import test from 'node:test';
import {buildCanopy,forestClass,buildingHeight} from '../src/world.ts';
import type {Polygon} from 'geojson';
const poly:Polygon={type:'Polygon',coordinates:[[[118.700,9.700],[118.710,9.700],[118.710,9.710],[118.700,9.710],[118.700,9.700]],[[118.703,9.703],[118.707,9.703],[118.707,9.707],[118.703,9.707],[118.703,9.703]]]};
const bounds={west:118.700,south:9.700,east:118.710,north:9.710};
const woods={geometry:poly,properties:{class:'wood'}};
test('canopy confined to mapped woodland excluding holes and explicit obstructions',()=>{
 const result=buildCanopy(bounds,[woods],[],15);
 assert.ok(result.features.length>0);assert.ok(result.features.length<=1000);
 const ids=new Set(result.features.map(f=>f.id));assert.equal(ids.size,result.features.length);
 for(const f of result.features){
  assert.ok(f.properties.height>f.properties.base);
  const ring=f.geometry.coordinates[0].slice(0,-1);
  const x=ring.reduce((n,p)=>n+p[0],0)/ring.length,y=ring.reduce((n,p)=>n+p[1],0)/ring.length;
  assert.ok(!(x>118.703&&x<118.707&&y>9.703&&y<9.707));
 }
 assert.equal(buildCanopy(bounds,[woods],[woods],15).features.length,0);
});
test('deterministic and no duplicate trees from overlapping tile polygons',()=>{
 const first=buildCanopy(bounds,[woods],[],15);
 assert.deepEqual(first,buildCanopy(bounds,[woods,woods],[],15));
 assert.equal(buildCanopy(bounds,[woods],[],13.9).features.length,0);
 assert.equal(buildCanopy(bounds,[{geometry:poly,properties:{class:'grass'}}],[],15).features.length,0);
});
test('height provenance never calls approximate render heights measured',()=>{
 assert.equal(forestClass({subclass:'mangrove'}),'mangrove');
 assert.equal(buildingHeight({render_height:NaN}).height,null);
 assert.equal(buildingHeight({render_height:10}).height,10);
 assert.match(buildingHeight({render_height:10}).source,/not independently measured/);
});
test('broad phase skips remote polygon ring tests while preserving local output',()=>{
 const remote=Array.from({length:500},(_,i)=>({geometry:{type:'Polygon' as const,coordinates:[[[120+i*.0001,10],[120+i*.0001,10.001],[120.01+i*.0001,10.001],[120+i*.0001,10]]]},properties:{class:'wood'}}));
 const baseline=buildCanopy(bounds,[woods],[],16);
 const stats={polygonTests:0,gridCandidates:0};
 const indexed=buildCanopy(bounds,[...remote,woods],[],16,stats);
 assert.deepEqual(indexed,baseline);
 assert.ok(stats.polygonTests<=stats.gridCandidates,'remote rings should never be evaluated');
 assert.ok(stats.gridCandidates>0);
});
