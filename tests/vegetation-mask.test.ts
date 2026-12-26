import test from 'node:test';
import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {vegetationMasks} from '../src/vegetation-mask-data.ts';
import {maskIndex,packedClass,createHistoricalForest,forestSourceNotice} from '../src/vegetation-mask.ts';
import {buildCanopy} from '../src/world.ts';
const tiles=new Map<string,Uint8Array>();
for(const tile of vegetationMasks)tiles.set(tile.id,gunzipSync(Buffer.from(await tile.load(),'base64')));
const sample=(p:readonly[number,number])=>{const at=maskIndex(p);return at?packedClass(tiles.get(at.id)!,at.index):null;};
test('packed vegetation mask matches exact WorldCover cell counts and receipts',()=>{
 let trees=0,mangroves=0;
 for(const tile of vegetationMasks){const data=tiles.get(tile.id)!;assert.equal(data.length,tile.packedBytes);assert.equal(createHash('sha256').update(data).digest('hex'),tile.sha256);
  let tree=0,mangrove=0;for(let i=0;i<1670*1977;i++){const kind=packedClass(data,i);if(kind==='woodland')tree++;else if(kind==='mangrove')mangrove++;}
  assert.equal(tree,tile.trees);assert.equal(mangrove,tile.mangroves);trees+=tree;mangroves+=mangrove;
 }
 assert.equal(trees,1143041);assert.equal(mangroves,54056);assert.equal(sample([117,11]),null);
 assert.equal(sample([120.2,12]),null);assert.match(forestSourceNotice,/2021.*100 m/);
});
test('actual El Nido source-backed forest east/south of town creates geometry without OSM forest polygons',()=>{
 const bounds={west:119.388,south:11.1765,east:119.395,north:11.1835};
 const output=buildCanopy(bounds,[],[],16,undefined,sample);
 assert.ok(output.features.length>100&&output.features.length<=1000);
 for(const f of output.features){assert.equal(f.properties.support,'worldcover-2021');const ring=f.geometry.coordinates[0].slice(0,-1);const p=ring.reduce((p,q)=>[p[0]+q[0]/ring.length,p[1]+q[1]/ring.length],[0,0]) as [number,number];assert.equal(sample(p),f.properties.class);}
 const obstacle={geometry:{type:'Polygon' as const,coordinates:[[[bounds.west,bounds.south],[bounds.east,bounds.south],[bounds.east,bounds.north],[bounds.west,bounds.north],[bounds.west,bounds.south]]]},properties:{class:'water'}};
 assert.equal(buildCanopy(bounds,[],[obstacle],16,undefined,sample).features.length,0);
 const combined=buildCanopy(bounds,[{...obstacle,properties:{class:'wood'}}],[],16,undefined,sample);assert.equal(new Set(combined.features.map(f=>f.id)).size,combined.features.length);assert.ok(combined.features.every(f=>f.properties.support==='osm'));
});
test('lazy historical tile loader retains only wanted bounds and cannot restore stale out-of-view tile',async()=>{
 let callback=0;const resolve=new Map<string,(v:Uint8Array)=>void>();
 const h=createHistoricalForest(()=>callback++,t=>new Promise(r=>resolve.set(t.id,r)));
 const n={west:119.388,east:119.396,south:11.176,north:11.185};
 const s={west:117.7,east:117.71,south:9,north:9.01};
 h.refresh(n);assert.deepEqual([...resolve.keys()],['0-1']);
 h.refresh(s);assert.deepEqual([...resolve.keys()],['0-1','1-0']);
 resolve.get('0-1')!(tiles.get('0-1')!);await new Promise(r=>setTimeout(r,0));assert.equal(callback,0);assert.equal(h.coverage().ready,0);
 resolve.get('1-0')!(tiles.get('1-0')!);await new Promise(r=>setTimeout(r,0));assert.equal(callback,1);assert.equal(h.coverage().ready,1);
 h.refresh(null);assert.equal(h.coverage().ready,0);
});
