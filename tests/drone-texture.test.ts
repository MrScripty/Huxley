import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {droneTextures,droneTileIntersects,groundPreviewMetres,droneTextureCredit,installDroneTexture} from '../src/drone-texture.ts';
import type {Map as GLMap} from 'maplibre-gl';
import {droneOverlayPrefix,repairOverlays} from '../src/overlay-order.ts';
import {sceneTextureBrightness,updateSceneTextureBrightness} from '../src/scene-texture.ts';
import type {LayerSpecification} from 'maplibre-gl';
const layer=(id:string,type:string,sourceLayer?:string):LayerSpecification=>({id,type,source:'test',...(sourceLayer?{'source-layer':sourceLayer}:{})}) as LayerSpecification;
test('actual pinned webp source checksums, stored bounds, masks and per-source attribution',()=>{
 assert.equal(droneTextures.length,6); assert.equal(new Set(droneTextures.map(t=>t.id)).size,6); assert.equal(new Set(droneTextures.map(t=>t.itemId)).size,6);
 for(const t of droneTextures){const image=readFileSync(new URL('../public/data/aerial/'+t.id+'.webp',import.meta.url));assert.equal(image.length,t.bytes);assert.equal(createHash('sha256').update(image).digest('hex'),t.sha256);assert.equal(image.subarray(0,4).toString(),'RIFF');assert.equal(image.subarray(8,12).toString(),'WEBP');assert.ok(t.validPixels>0&&t.validPixels<t.width*t.height);assert.ok(groundPreviewMetres(t)>.25&&groundPreviewMetres(t)<.8);assert.ok(t.nativeMetres<groundPreviewMetres(t));assert.match(droneTextureCredit(t),/CC BY 4\.0/);const p=t.center;assert.ok(droneTileIntersects(t,[p.lng-.0001,p.lat-.0001,p.lng+.0001,p.lat+.0001],17));assert.equal(droneTileIntersects(t,t.bounds,13.99),false);assert.equal(droneTileIntersects(t,[0,0,1,1],17),false);}
});
test('local drone imagery is ordered above regional and detail imagery but below existing road/building/vegetation/shadow and analyses, and responds to solar display only',()=>{
 const ids=[droneOverlayPrefix+'ppc','huxley-building-ground-shadow','huxley-historical-building-height','huxley-vegetation'];
 let layers=[layer(ids[0],'raster'),layer('huxley-sentinel-detail-2021','raster'),layer('huxley-sentinel-regional-N09E118','raster'),layer('huxley-worldcover-2021-0-0','raster'),layer(ids[1],'raster'),layer(ids[2],'fill-extrusion'),layer(ids[3],'custom'),layer('road','line','transportation'),layer('huxley-flood-screen-raster','raster'),layer('atlas-buildings','fill-extrusion','building')];
 const writes:string[]=[];const map={getStyle:()=>({layers}),getLayer:(id:string)=>layers.find(l=>l.id===id),moveLayer:(id:string,before?:string)=>{const moving=layers.find(l=>l.id===id)!;layers=layers.filter(l=>l.id!==id);layers.splice(before?layers.findIndex(l=>l.id===before):layers.length,0,moving);},setPaintProperty:(id:string)=>writes.push(id)} as unknown as GLMap;
 repairOverlays(map);const order=layers.map(l=>l.id),d=order.indexOf(ids[0]);for(const id of ['huxley-sentinel-detail-2021','huxley-sentinel-regional-N09E118'])assert.ok(order.indexOf(id)<d);for(const id of [...ids.slice(1),'huxley-worldcover-2021-0-0','road','huxley-flood-screen-raster','atlas-buildings'])assert.ok(order.indexOf(id)>d,id);
 updateSceneTextureBrightness(map,-18);assert.equal(sceneTextureBrightness(map),.36);assert.deepEqual(writes.sort(),[ids[0],'huxley-sentinel-detail-2021','huxley-sentinel-regional-N09E118'].sort());
});
test('local source attaches only on close intersecting view, detaches on exit/off/error, and permits retry',()=>{
 type EventHandler=(e:any)=>void;const listeners=new Map<string,EventHandler>();let zoom=7,view=[118,9,119,10];const sources=new Map<string,any>();let layers:LayerSpecification[]=[];let status='';let loads=0;const t=droneTextures[0];
 const fake={getStyle:()=>({layers}),getBounds:()=>({getWest:()=>view[0],getSouth:()=>view[1],getEast:()=>view[2],getNorth:()=>view[3]}),getZoom:()=>zoom,getLayer:(id:string)=>layers.find(l=>l.id===id),getSource:(id:string)=>sources.get(id),addSource:(id:string,s:any)=>{sources.set(id,s);loads++;},removeSource:(id:string)=>sources.delete(id),isSourceLoaded:()=>true,addLayer:(l:LayerSpecification)=>layers.push(l),removeLayer:(id:string)=>{layers=layers.filter(l=>l.id!==id)},moveLayer:()=>{},on:(event:string,fn:EventHandler)=>listeners.set(event,fn)} as unknown as GLMap;
 Object.defineProperty(globalThis,'document',{value:{baseURI:'https://example.org/Huxley/'},configurable:true});try{const enable=installDroneTexture(fake,s=>status=s,[t]);enable(true);assert.equal(loads,0);zoom=17;listeners.get('moveend')!({});const id=droneOverlayPrefix+t.id;assert.equal(sources.get(id).url,'https://example.org/Huxley/data/aerial/ppc.webp');assert.match(status,/available in view/);listeners.get('error')!({sourceId:id});assert.equal(sources.size,0);assert.match(status,/could not load/);listeners.get('moveend')!({});assert.equal(loads,1);enable(false);enable(true);assert.equal(loads,2);zoom=13;listeners.get('moveend')!({});assert.equal(sources.size,0);assert.match(status,/No local/);zoom=17;view=[0,0,1,1];listeners.get('moveend')!({});assert.equal(loads,2);}finally{delete (globalThis as any).document;}
});
