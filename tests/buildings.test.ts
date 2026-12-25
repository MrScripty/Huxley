import assert from 'node:assert/strict';
import test from 'node:test';
import type {MapGeoJSONFeature} from 'maplibre-gl';
import {buildingLayer,describeBuilding,eligibleBuilding,pickFeature} from '../src/buildings.ts';
test('hide_3d parent outlines and invalid heights are not rendered as duplicate volumes',()=>{
 for(const hide_3d of [true,1,'1','true'])assert.equal(eligibleBuilding({hide_3d,render_height:12}),false);
 assert.equal(eligibleBuilding({render_height:12,render_min_height:13}),false);
 assert.equal(eligibleBuilding({render_height:12,render_min_height:4}),true);
 assert.equal(eligibleBuilding({render_height:0}),false);
 assert.ok('filter' in buildingLayer('openmaptiles'));
});
test('unlabeled buildings are inspectable, overlapping POI does not steal extruded face',()=>{
 const feature=(sourceLayer:string,id:string,properties:Record<string,unknown>)=>({sourceLayer,layer:{id},properties}) as unknown as MapGeoJSONFeature;
 const poi=feature('poi','poi',{name:'Shop'}),footprint=feature('building','building',{render_height:5}),face=feature('building','atlas-buildings',{render_height:7});
 assert.equal(pickFeature([poi,footprint,face]),face);assert.equal(pickFeature([poi,footprint]),footprint);
 assert.equal(describeBuilding(face.properties).title,'Mapped building footprint');assert.match(describeBuilding(face.properties).description,/not survey/);
});
import {validateStyleMin} from '@maplibre/maplibre-gl-style-spec';
import {BUILDING_3D_MIN_ZOOM,BUILDING_FULL_HEIGHT_ZOOM} from '../src/buildings.ts';
test('building LOD and provider color expression validate against installed MapLibre style spec',()=>{
 const layer=buildingLayer('openmaptiles');
 assert.equal(layer.minzoom,BUILDING_3D_MIN_ZOOM);
 assert.ok(BUILDING_FULL_HEIGHT_ZOOM>BUILDING_3D_MIN_ZOOM);
 const report=validateStyleMin({version:8,sources:{openmaptiles:{type:'vector',tiles:['https://example.invalid/{z}/{x}/{y}.pbf']}},layers:[layer]});
 assert.deepEqual(report.map(e=>e.message),[]);
 assert.equal(layer.type,'fill-extrusion');
 if(layer.type==='fill-extrusion'){
  assert.deepEqual(layer.paint?.['fill-extrusion-height'],['interpolate',['linear'],['zoom'],BUILDING_3D_MIN_ZOOM,0,BUILDING_FULL_HEIGHT_ZOOM,['to-number',['get','render_height'],0]]);
  assert.deepEqual(layer.paint?.['fill-extrusion-base'],['interpolate',['linear'],['zoom'],BUILDING_3D_MIN_ZOOM,0,BUILDING_FULL_HEIGHT_ZOOM,['to-number',['get','render_min_height'],0]]);
 }
});
