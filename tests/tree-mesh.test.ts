import assert from 'node:assert/strict';
import test from 'node:test';
import {treeMesh,MAX_TREE_MESH_VERTICES,type TreeInstance} from '../src/tree-mesh.ts';
import {canopyInstances,buildCanopy,localCanopyBounds,installVegetation} from '../src/world.ts';
import {translateProjection} from '../src/tree-renderer.ts';
import maplibregl from 'maplibre-gl';
const tree:TreeInstance={x:0,y:0,z:0,radius:3,height:9,scale:1,seed:82,shape:'broadleaf'};
test('tapered branching foliage is deterministic, real non-flat 3D triangles with varied colors',()=>{
 const a=treeMesh([tree],true),b=treeMesh([tree],true),far=treeMesh([tree],false);
 assert.deepEqual(a,b);assert.equal(a.count,1);assert.ok(a.vertices.length>far.vertices.length*2);
 assert.equal(a.vertices.length%27,0);let low=Infinity,high=-Infinity;
 const greens=new Set<number>();for(let i=0;i<a.vertices.length;i+=9){const [x,y,z,nx,ny,nz,r,g,b]=a.vertices.slice(i,i+9);assert.ok([x,y,z,nx,ny,nz,r,g,b].every(Number.isFinite));low=Math.min(low,z);high=Math.max(high,z);assert.ok(Math.abs(Math.hypot(nx,ny,nz)-1)<1e-5);greens.add(g);}
 assert.ok(low<=-.19&&high>8);assert.ok(greens.size>20);
 assert.notDeepEqual(a.vertices,treeMesh([{...tree,shape:'mangrove'}],true).vertices);
 assert.notDeepEqual(a.vertices,treeMesh([{...tree,seed:85}],true).vertices);
});
test('mesh bounded and count reflects only whole rendered trees',()=>{
 const trees=Array.from({length:1000},(_,i)=>({...tree,x:i,seed:i}));
 const r=treeMesh(trees,true);assert.ok(r.count>100&&r.count<1000);assert.ok(r.vertices.length/9<=MAX_TREE_MESH_VERTICES);assert.equal(r.vertices.length,r.count*treeMesh([tree],true).vertices.length);const mobile=treeMesh(trees,false,95000);assert.ok(mobile.count>100&&mobile.vertices.length/9<=95000);
});
test('local horizon cap and source-derived elevation convert to conformal mercator metres',()=>{
 const frame=localCanopyBounds({west:110,east:125,south:5,north:20},{lng:118.7,lat:9.7},20);assert.ok(frame.east-frame.west<.009);
 const bounds={west:118.7,south:9.7,east:118.701,north:9.701};
 const polygon={type:'Polygon' as const,coordinates:[[[118.7,9.7],[118.701,9.7],[118.701,9.701],[118.7,9.701],[118.7,9.7]]]};
 const data=buildCanopy(bounds,[{geometry:polygon,properties:{class:'wood'}}],[],18);
 const origin=maplibregl.MercatorCoordinate.fromLngLat([118.7,9.7],0);
 assert.equal(canopyInstances(data,origin,()=>null).length,0);let sampled=0;const cap=canopyInstances(data,origin,()=>{sampled++;return 5;},5);assert.equal(sampled,5);assert.equal(cap.length,5);
 const grown=canopyInstances(data,origin,()=>125);assert.ok(grown.length>0);assert.ok(grown.every(t=>Math.abs(t.z/t.scale-125)<1e-4&&t.radius>1));
 const m=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];assert.deepEqual([...translateProjection(m,[.1,.2,2])].slice(12),[Math.fround(.1),Math.fround(.2),2,1]);
});

test('vegetation readiness depends on DEM and mapped polygons, not pending optional imagery',async()=>{
 let sourceReady=false,enabled=true,elevationQueries=0,unrelated=false;const statuses:Array<[number,number]>=[];
 const events=new Map<string,Function[]>(),layers=[{id:'wood',type:'fill',source:'openmaptiles','source-layer':'landcover'}];const polygon={geometry:{type:'Polygon',coordinates:[[[118.7,9.7],[118.701,9.7],[118.701,9.701],[118.7,9.701],[118.7,9.7]]]},properties:{class:'wood'}};
 let custom:any;const map:any={addLayer:(l:any)=>{custom=l;},getStyle:()=>({layers}),getLayer:(id:string)=>id===custom?.id?custom:undefined,isStyleLoaded:()=>unrelated,getZoom:()=>18,getTerrain:()=>({source:'atlas-dem'}),getSource:(id:string)=>id==='atlas-dem'?{}:undefined,isSourceLoaded:()=>sourceReady,getBounds:()=>({getWest:()=>118.7,getSouth:()=>9.7,getEast:()=>118.701,getNorth:()=>9.701}),getCenter:()=>({lng:118.7005,lat:9.7005}),getCanvas:()=>({clientWidth:1000}),queryRenderedFeatures:()=>[polygon],queryTerrainElevation:()=>{elevationQueries++;return 12;},on:(k:string,f:Function)=>events.set(k,[...(events.get(k)??[]),f]),once:(k:string,f:Function)=>events.set(k,[...(events.get(k)??[]),f])}; 
 const emit=(k:string,e?:unknown)=>{for(const f of events.get(k)??[])f(e);};
 const wait=()=>new Promise(r=>setTimeout(r,420));
 const set=installVegetation(map,()=>enabled,(a,b)=>statuses.push([a,b]));
 await wait();assert.equal(elevationQueries,0);
 sourceReady=true;emit('sourcedata',{sourceId:'atlas-dem',isSourceLoaded:true});await wait();assert.ok(elevationQueries>0);await wait();const n=elevationQueries;
 // An idle after unrelated lazy raster settles must not trigger a duplicate geometry rebuild.
 unrelated=true;emit('sourcedata',{sourceId:'satellite-image',isSourceLoaded:true});emit('idle');await wait();assert.equal(elevationQueries,n);
 enabled=false;set();await wait();assert.deepEqual(statuses.at(-1),[0,0]);
 emit('remove');
});
