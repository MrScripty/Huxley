import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {townDetailTiles} from '../src/sentinel-town-detail-data.ts';
import {townDetailVisible} from '../src/sentinel-town-detail.ts';
import {isSceneTexture} from '../src/scene-texture.ts';
import {sentinelTownDetailPrefix,overlayBefore,droneOverlayPrefix,regionalOverlayPrefix} from '../src/overlay-order.ts';
import type {LayerSpecification} from 'maplibre-gl';
const receipt=JSON.parse(readFileSync(new URL('../docs/sentinel-local-detail-receipt.json',import.meta.url),'utf8'));
test('four native-resolution bounded assets and actual source identities match committed receipt',()=>{
 assert.equal(townDetailTiles.length,4);
 assert.equal(townDetailTiles.reduce((sum,t)=>sum+t.bytes,0),271410);
 for(const t of townDetailTiles){
  const b=readFileSync(new URL('../public/data/sentinel-detail/'+t.id+'.webp',import.meta.url));
  assert.equal(b.length,t.bytes);assert.equal(createHash('sha256').update(b).digest('hex'),t.imageSHA256);
  assert.equal(t.width,1080);assert.equal(t.height,1080);
  assert.ok(Math.abs(t.bounds[2]-t.bounds[0]-1080/12000)<1e-12);
  assert.ok(Math.abs(t.bounds[3]-t.bounds[1]-1080/12000)<1e-12);
  const source=receipt.sites.find((s:{id:string})=>s.id===t.id);
  assert.equal(source.imageSHA256,t.imageSHA256);assert.equal(source.validPixels,t.validPixels);
  assert.ok(townDetailVisible(t,[t.center.lng,t.center.lat,t.center.lng,t.center.lat],14));
  assert.ok(!townDetailVisible(t,[t.center.lng,t.center.lat,t.center.lng,t.center.lat],9));
  assert.ok(!townDetailVisible(t,[118,7,118.2,7.2],14));
 }
 assert.equal(townDetailTiles.find(t=>t.id==='brookes-point')?.validPixels,921293);
});
test('higher-resolution town photos participate in visual daylight and remain below drone/class layers',()=>{
 const town=sentinelTownDetailPrefix+'roxas',drone=droneOverlayPrefix+'sample',regional=regionalOverlayPrefix+'N10E119';
 assert.equal(isSceneTexture(town),true);
 const layers=[{id:regional,type:'raster',source:'x'},{id:drone,type:'raster',source:'x'},{id:'huxley-worldcover-2021',type:'raster',source:'x'}] as LayerSpecification[];
 assert.equal(overlayBefore(layers,town),drone);
 assert.equal(overlayBefore([{id:town,type:'raster',source:'x'},...layers],regional),town);
});
