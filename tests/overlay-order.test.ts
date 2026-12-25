import assert from 'node:assert/strict';
import test from 'node:test';
import type {Map as GLMap,LayerSpecification} from 'maplibre-gl';
import {overlayBefore,repairOverlays,overlayOrder} from '../src/overlay-order.ts';
const layer=(id:string,sourceLayer?:string):LayerSpecification=>({id,type:'raster',source:'test',...(sourceLayer?{'source-layer':sourceLayer}:{})}) as LayerSpecification;
test('different optional overlay insertion order converges to stable imagery/classification/hillshade under roads',()=>{
 const roads=layer('roads','transportation'),photo=layer(overlayOrder[0]),detail=layer(overlayOrder[1]),cover=layer(overlayOrder[2]),shade=layer(overlayOrder[3]);
 let layers=[shade,cover,photo,detail,roads];const map={
  getStyle:()=>({layers}),getLayer:(id:string)=>layers.find(l=>l.id===id),
  moveLayer:(id:string,before:string)=>{const moving=layers.find(l=>l.id===id)!;layers=layers.filter(l=>l.id!==id);layers.splice(layers.findIndex(l=>l.id===before),0,moving);}
 } as unknown as GLMap;
 assert.equal(overlayBefore([shade,roads],overlayOrder[0]),shade.id);
 repairOverlays(map);assert.deepEqual(layers.map(l=>l.id),[photo.id,detail.id,cover.id,shade.id,roads.id]);
 // Date switching replaces the photo layer; ordering must remain invariant.
 layers=[cover,shade,detail,photo,roads];repairOverlays(map);assert.deepEqual(layers.map(l=>l.id),[photo.id,detail.id,cover.id,shade.id,roads.id]);
});
