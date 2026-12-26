/** CPU geometry benchmark, not browser frame-rate or actual walk accessibility.
 * Run: node --experimental-strip-types scripts/benchmark-walk-clearance.mjs /path/to/pinned-tiles
 * Files are the same two pinned ODbL PPC tiles as building-height pilot, fetched
 * separately by operator, no new runtime network access. */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import os from 'node:os';
import {VectorTile} from '@mapbox/vector-tile';
import Pbf from 'pbf';
import {GroundObstacleIndex,segmentBlocked} from '../src/wayfinding.ts';
import {findWalkSpawn,eligibleWalkRoad} from '../src/walk-spawn.ts';
const directory=process.argv[2];if(!directory)throw Error('Supply pinned actual source tile directory');
const digests={'13595-7746.pbf':'612d800d7fdf4ca119f5fd3b83a904aefe96bb266615ab2fcc75e94c41dc02d8','13596-7746.pbf':'6b4071f71791ce2b03bd6efb14e89cca9ff23315b792461d7d762c6481c644dd'};
const tiles=Object.entries(digests).map(([name,sha])=>{const blob=fs.readFileSync(path.join(directory,name));assert.equal(crypto.createHash('sha256').update(blob).digest('hex'),sha);return {xy:name.replace('.pbf','').split('-').map(Number),tile:new VectorTile(new Pbf(blob))};});
const obstacles=[],lines=[];
for(const kind of ['building','water'])for(const {xy,tile} of tiles){const layer=tile.layers[kind];if(!layer)continue;for(let i=0;i<layer.length;i++)obstacles.push({kind,geometry:layer.feature(i).toGeoJSON(...xy,14).geometry});}
for(const {xy,tile} of tiles){const layer=tile.layers.transportation;for(let i=0;i<layer.length;i++){const f=layer.feature(i);if(!eligibleWalkRoad(f.properties))continue;const g=f.toGeoJSON(...xy,14).geometry;if(g.type==='LineString')lines.push(g.coordinates);if(g.type==='MultiLineString')lines.push(...g.coordinates);}}
const rays=[];let seed=1234678;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
for(let i=0;i<1500;i++){const p={lng:118.7334+rand()*.010,lat:9.7342+rand()*.010},angle=rand()*Math.PI*2,meters=i%2===0?.11:25*rand();rays.push([p,{lng:p.lng+Math.sin(angle)*meters/109600,lat:p.lat+Math.cos(angle)*meters/111195}]);}
const timings={original_exact_scan_ms:[],index_build_ms:[],indexed_scan_ms:[],indexed_spawn_including_build_ms:[]};let outcomes,spawn;
for(let n=0;n<7;n++){
 let at=performance.now();const direct=rays.map(([p,q])=>segmentBlocked(p,q,obstacles)),dt=performance.now()-at;
 at=performance.now();const index=new GroundObstacleIndex(obstacles),build=performance.now()-at;
 at=performance.now();const indexed=rays.map(([p,q])=>index.blocked(p,q)),scan=performance.now()-at;assert.deepEqual(indexed,direct);outcomes=direct;
 at=performance.now();spawn=findWalkSpawn({lng:118.7384,lat:9.7392},0,lines,obstacles);const spawnMs=performance.now()-at;
 if(n>=2){timings.original_exact_scan_ms.push(dt);timings.index_build_ms.push(build);timings.indexed_scan_ms.push(scan);timings.indexed_spawn_including_build_ms.push(spawnMs);}
}
console.log(JSON.stringify({source:'OpenFreeMap 20261220_080001_pt / ODbL 1.0',digests,environment:{node:process.version,platform:process.platform,arch:process.arch,cpu:os.cpus()[0]?.model??'unknown'},warmups:2,batches:5,polygons:obstacles.reduce((a,o)=>a+(o.geometry.type==='Polygon'?1:o.geometry.coordinates.length),0),eligible_road_lines:lines.length,rays:rays.length,outcomes:{clear:outcomes.filter(x=>x===null).length,building:outcomes.filter(x=>x==='building').length,water:outcomes.filter(x=>x==='water').length},spawn,timings},null,2));
