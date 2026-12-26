import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import test from 'node:test';
import {canopyGuide} from '../src/el-nido-canopy-guide-data.ts';
import {modeledCanopyHeight} from '../src/canopy-height-guide.ts';
import {buildCanopy,canopyInstances} from '../src/world.ts';
import maplibregl from 'maplibre-gl';
const R=6378137,DEG=Math.PI/180;
const grid=Uint8Array.from(atob(canopyGuide.dataBase64),x=>x.charCodeAt(0));
const [west,south,east,north]=canopyGuide.bounds;
const center=(index:number):[number,number]=>[(canopyGuide.origin[0]+(index%128+.5)*canopyGuide.blockSpacing)/R/DEG,Math.atan(Math.sinh((canopyGuide.origin[1]-(Math.floor(index/128)+.5)*canopyGuide.blockSpacing)/R))/DEG];
test('actual source guide hash, support counts and native-to-block scale',()=>{
 assert.equal(createHash('sha256').update(grid).digest('hex'),canopyGuide.guideSHA256);
 assert.equal(grid.length,16384);assert.equal(grid.filter(x=>x>0).length,4627);assert.equal(Math.max(...grid),36);assert.equal(canopyGuide.acquisition,'2016-12-12');assert.equal(canopyGuide.blockSpacing,canopyGuide.spacing*8);
 const first=grid.findIndex(x=>x>=20);assert.equal(modeledCanopyHeight(center(first)),grid[first]);
 assert.equal(modeledCanopyHeight(center(grid.indexOf(0))),null);
 for(const p of [[west-.001,north],[east,north],[west,south],[NaN,north],[0,0]] as [number,number][])assert.equal(modeledCanopyHeight(p),null);
});
test('model scales only existing supported placements; unchanged identity, footprint, fallback and obstructions',()=>{
 const b={west,south,east,north};const fallback=()=> 'woodland' as const;
 const before=buildCanopy(b,[],[],17,undefined,fallback);const after=buildCanopy(b,[],[],17,undefined,fallback,modeledCanopyHeight);
 assert.equal(before.features.length,after.features.length);assert.ok(after.features.length>0);
 const byId=new Map(before.features.map(f=>[f.id,f]));const modeled=after.features.filter(f=>f.properties.heightSource==='historical-canopy-model');assert.ok(modeled.length>70);assert.ok(modeled.some(f=>f.properties.height>20));
 for(const f of after.features){const previous=byId.get(f.id)!;assert.deepEqual(f.geometry,previous.geometry);assert.equal(f.properties.support,previous.properties.support);if(f.properties.heightSource==='procedural')assert.equal(f.properties.height,previous.properties.height);}
 assert.deepEqual(buildCanopy(b,[],[],17,undefined,fallback,()=>Infinity),before);
 assert.equal(buildCanopy(b,[],[],17,undefined,undefined,modeledCanopyHeight).features.length,0);
 const obstruction={geometry:{type:'Polygon' as const,coordinates:[[[west,south],[east,south],[east,north],[west,north],[west,south]]]},properties:{class:'building'}};
 assert.equal(buildCanopy(b,[],[obstruction],17,undefined,fallback,modeledCanopyHeight).features.length,0);
 const origin=maplibregl.MercatorCoordinate.fromLngLat([119.3915,11.186],0);const plain=canopyInstances(before,origin,()=>0,300),guided=canopyInstances(after,origin,()=>0,300);assert.equal(plain.length,guided.length);assert.equal(guided.length,300);assert.ok(guided.some((x,i)=>x.height!==plain[i].height));
});
