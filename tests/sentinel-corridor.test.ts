import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {corridorTiles} from '../src/sentinel-corridor-data.ts';
import {visibleCorridorTiles} from '../src/sentinel-corridor.ts';
import {isSceneTexture} from '../src/scene-texture.ts';
import {overlayBefore,sentinelCorridorPrefix,sentinelTownDetailPrefix,droneOverlayPrefix,regionalOverlayPrefix} from '../src/overlay-order.ts';
import type {LayerSpecification} from 'maplibre-gl';
const manifest=JSON.parse(readFileSync(new URL('../docs/sentinel-corridor-receipt.json',import.meta.url),'utf8'));
test('actual 21 native source block hashes, exact neighboring edges and quantified unavailable pixels',()=>{
 assert.equal(corridorTiles.length,21);assert.equal(manifest.totalPixels,22020096);
 assert.equal(corridorTiles.reduce((s,t)=>s+t.validPixels,0),21611248);
 assert.equal(corridorTiles.reduce((s,t)=>s+t.bytes,0),1185552);
 const byPosition=new Map(corridorTiles.map(t=>[`${t.row},${t.col}`,t]));
 const seen=new Set<string>();const queue=[corridorTiles[0]];
 while(queue.length){const t=queue.pop()!;if(seen.has(t.id))continue;seen.add(t.id);for(const [dr,dc] of [[1,0],[-1,0],[0,1],[0,-1]]){const n=byPosition.get(`${t.row+dr},${t.col+dc}`);if(n&&!seen.has(n.id))queue.push(n);}}
 assert.equal(seen.size,21);
 for(const t of corridorTiles){
  const b=readFileSync(new URL('../public/data/sentinel-corridor/'+t.id+'.webp',import.meta.url));
  assert.equal(b.length,t.bytes);assert.equal(createHash('sha256').update(b).digest('hex'),t.imageSHA256);
  assert.equal(t.width,1024);assert.equal(t.height,1024);
  assert.deepEqual(t.bounds,[118+t.col*1024/12000,10-(t.row+1)*1024/12000,118+(t.col+1)*1024/12000,10-t.row*1024/12000]);
  const next=byPosition.get(`${t.row},${t.col+1}`);if(next)assert.equal(t.bounds[2],next.bounds[0]);
  const down=byPosition.get(`${t.row+1},${t.col}`);if(down)assert.equal(t.bounds[1],down.bounds[3]);
 }
});
test('regional viewport or outside loads zero corridor; bounded local viewport fetches only intersecting block',()=>{
 assert.deepEqual(visibleCorridorTiles([118,9,119,10],11.99),[]);
 assert.deepEqual(visibleCorridorTiles([120.5,10,120.7,10.2],14),[]);
 assert.deepEqual(visibleCorridorTiles([118.63,9.69,118.65,9.71],14).map(x=>x.id),['r3c7']);
 for(const [lng,lat] of [[118.7384,9.7392],[118.5484,9.4371],[118.4039,9.2694]])assert.ok(visibleCorridorTiles([lng,lat,lng,lat],14).length);
});
test('corridor ranks below old pilot, existing towns and drone, above historical regional',()=>{
 const corridor=sentinelCorridorPrefix+'r3c7',town=sentinelTownDetailPrefix+'aborlan',drone=droneOverlayPrefix+'ppc',regional=regionalOverlayPrefix+'N09E118';
 const layer=(id:string)=>({id,type:'raster',source:'x'}) as LayerSpecification;
 assert.equal(isSceneTexture(corridor),true);
 assert.equal(overlayBefore([layer(regional),layer(town),layer(drone),layer('huxley-sentinel-detail-2021')],corridor),'huxley-sentinel-detail-2021');
 assert.equal(overlayBefore([layer(corridor),layer(town),layer(drone)],regional),corridor);
});
