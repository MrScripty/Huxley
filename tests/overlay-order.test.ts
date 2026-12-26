import assert from 'node:assert/strict';
import test from 'node:test';
import type {Map as GLMap,LayerSpecification} from 'maplibre-gl';
import {overlayBefore,repairOverlays,overlayOrder,isMappedWaterFill,WATER_SURFACE_ID} from '../src/overlay-order.ts';
const layer=(id:string,type:string,sourceLayer?:string):LayerSpecification=>({id,type,source:'test',...(sourceLayer?{'source-layer':sourceLayer}:{})}) as LayerSpecification;
const buildMap=(initial:LayerSpecification[])=>{
 let layers=[...initial], moved:string[]=[];
 const map={
  getStyle:()=>({layers}),getLayer:(id:string)=>layers.find(l=>l.id===id),
  moveLayer:(id:string,before?:string)=>{moved.push(id);const moving=layers.find(l=>l.id===id)!;layers=layers.filter(l=>l.id!==id);if(before===undefined)layers.push(moving);else layers.splice(layers.findIndex(l=>l.id===before),0,moving);}
 } as unknown as GLMap;
 return {map,order:()=>layers.map(l=>l.id),moved};
};
test('mapped water masks DEM shading only; optional imagery and semantic layers stay above',()=>{
 const water=layer('water','fill','water'), river=layer('river','line','waterway'),roads=layer('roads','line','transportation'),label=layer('label','symbol','place');
 const [shade,photo,detail,cover]=overlayOrder.map(id=>layer(id,'raster'));
 assert.equal(isMappedWaterFill(water),true);
 assert.equal(isMappedWaterFill(layer('notPolygon','line','water')),false);
 assert.equal(isMappedWaterFill(river),false);
 assert.equal(overlayBefore([water,roads],shade.id as typeof overlayOrder[number]),water.id);
 const {map,order,moved}=buildMap([photo,river,water,cover,shade,detail,roads,label]);
 repairOverlays(map);assert.deepEqual(order(),[river.id,shade.id,water.id,photo.id,detail.id,cover.id,roads.id,label.id]);
 assert.ok(moved.every(x=>overlayOrder.includes(x as typeof overlayOrder[number])));
 // Date switch / arbitrary insertion: same order; original provider layers never moved.
 const again=buildMap([river,detail,shade,water,cover,photo,roads,label]);
 repairOverlays(again.map);assert.deepEqual(again.order(),order());
});
test('without any mapped water, no fake mask is installed and existing semantic order is preserved',()=>{
 const waterway=layer('waterway','line','waterway'), roads=layer('roads','line','transportation'),label=layer('label','symbol','place');
 const [shade,photo,detail,cover]=overlayOrder.map(id=>layer(id,'raster'));
 const {map,order}=buildMap([waterway,cover,shade,detail,photo,roads,label]);
 repairOverlays(map);
 assert.deepEqual(order(),[waterway.id,shade.id,photo.id,detail.id,cover.id,roads.id,label.id]);
});
test('regional imagery below detail and classification, above water and historic image',()=>{
 const water=layer('water','fill','water'),road=layer('road','line','transportation');
 const [shade,nasa,detail,cover]=overlayOrder.map(id=>layer(id,'raster'));
 const r1=layer('huxley-sentinel-regional-N08E117','raster'),r2=layer('huxley-sentinel-regional-N09E118','raster');
 const {map,order}=buildMap([detail,water,cover,shade,r1,nasa,r2,road]);
 repairOverlays(map);const ids=order();
 assert.ok(ids.indexOf(shade.id)<ids.indexOf(water.id));
 for(const r of [r1,r2]){
  assert.ok(ids.indexOf(nasa.id)<ids.indexOf(r.id));assert.ok(ids.indexOf(r.id)<ids.indexOf(detail.id));
 }
 assert.ok(ids.indexOf(detail.id)<ids.indexOf(cover.id));assert.ok(ids.indexOf(cover.id)<ids.indexOf(road.id));
});

test('native and owned building geometry remains above imagery with no road or label anchor',()=>{
 const bg=layer('background','background'),foot=layer('building','fill','building'),native=layer('building-3d','fill-extrusion','building');
 const walls=layer('atlas-buildings','fill-extrusion','building'),roof=layer('huxley-building-roofs','fill-extrusion','building');
 const [shade,nasa,detail,cover]=overlayOrder.map(id=>layer(id,'raster'));
 const regional=layer('huxley-sentinel-regional-N08E117','raster');
 const {map,order,moved}=buildMap([bg,foot,native,walls,roof,detail,cover,regional,nasa,shade]);
 repairOverlays(map);
 assert.deepEqual(order(),[bg.id,shade.id,nasa.id,regional.id,detail.id,cover.id,foot.id,native.id,walls.id,roof.id]);
 assert.ok(moved.every(id=>[shade.id,nasa.id,detail.id,cover.id,regional.id].includes(id)));
 assert.equal(overlayBefore([bg,foot,layer('roads','line','transportation')],detail.id as typeof overlayOrder[number]),foot.id);
});

test('water-only style orders late imagery above native water and below analytic layers',()=>{
 const bg=layer('background','background'),water=layer('water','fill','water'),river=layer('river','line','waterway');
 const [shade,nasa,detail,cover]=overlayOrder.map(id=>layer(id,'raster'));
 const regional=layer('huxley-sentinel-regional-N08E117','raster');
 const m=buildMap([bg,water,river,shade,nasa,detail,regional]);repairOverlays(m.map);
 assert.deepEqual(m.order(),[bg.id,shade.id,water.id,river.id,nasa.id,regional.id,detail.id]);
 assert.ok(!m.moved.includes(water.id));assert.ok(!m.moved.includes(river.id));
 const hazard=layer('huxley-flood-screen-raster','raster'),admin=layer('huxley-administrative-fill','fill');
 const withAnalytic=buildMap([bg,water,river,hazard,admin,nasa,cover,detail,regional,shade]);
 repairOverlays(withAnalytic.map);
 assert.deepEqual(withAnalytic.order(),[bg.id,shade.id,water.id,river.id,nasa.id,regional.id,detail.id,cover.id,hazard.id,admin.id]);
 assert.ok(!withAnalytic.moved.includes(hazard.id));
});

test('local mapped-water surface remains above source photos and below analytic classes, roads and buildings',()=>{
 const water=layer('water','fill','water'),road=layer('road','line','transportation'),building=layer('building','fill','building');
 const [shade,nasa,detail,cover]=overlayOrder.map(id=>layer(id,'raster'));
 const ripples=layer(WATER_SURFACE_ID,'raster'),drone=layer('huxley-drone-photo-pilot','raster'),hazard=layer('huxley-flood-screen-raster','raster');
 const m=buildMap([water,ripples,road,building,hazard,drone,detail,cover,nasa,shade]);repairOverlays(m.map);const order=m.order();
 assert.ok(order.indexOf(drone.id)<order.indexOf(ripples.id));assert.ok(order.indexOf(detail.id)<order.indexOf(ripples.id));
 for(const l of [cover,road,building,hazard])assert.ok(order.indexOf(ripples.id)<order.indexOf(l.id));
});
