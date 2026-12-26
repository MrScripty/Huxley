import test from 'node:test';import assert from 'node:assert/strict';
import type {Map as GLMap,LineLayerSpecification} from 'maplibre-gl';
import {streetPaint,installStreetMaterial} from '../src/street-material.ts';
const layer=(id:string,source='openmaptiles',sourceLayer='transportation'):LineLayerSpecification=>({id,type:'line',source,'source-layer':sourceLayer});
test('only native surface transportation line styles get illustrative material',()=>{
 for(const id of ['road_minor','road_minor_casing','road_path_pedestrian','road_motorway_link'])assert.ok(streetPaint(layer(id)));
 for(const id of ['bridge_minor','tunnel_minor','road_major_rail','road_transit_rail','road_unknown'])assert.equal(streetPaint(layer(id)),null);
 assert.equal(streetPaint(layer('road_minor','custom')),null);
 assert.equal(streetPaint(layer('road_minor','openmaptiles','waterway')),null);
});
test('ground mode restores original exact provider paints, preserving other layers and visibility',()=>{
 const layers=[layer('road_minor'),layer('road_minor_casing'),layer('bridge_minor')];
 const initial={color:['case',true,'#fff','#000'],width:['interpolate',['linear'],['zoom'],10,2,20,12]};
 const writes:Array<[string,string,unknown]>=[];const map={getStyle:()=>({layers}),getLayer:(id:string)=>layers.find(l=>l.id===id),getPaintProperty:(_id:string,key:string)=>key==='line-color'?initial.color:initial.width,setPaintProperty:(id:string,key:string,v:unknown)=>writes.push([id,key,v])} as unknown as GLMap;
 const change=installStreetMaterial(map);assert.equal(change(false),0);assert.equal(writes.length,0);
 assert.equal(change(true),2);assert.equal(writes.length,4);assert.equal(change(true),2);assert.equal(writes.length,4);
 assert.equal(change(false),0);assert.deepEqual(writes.slice(4),[['road_minor','line-color',initial.color],['road_minor','line-width',initial.width],['road_minor_casing','line-color',initial.color],['road_minor_casing','line-width',initial.width]]);
});
