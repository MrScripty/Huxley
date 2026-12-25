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
