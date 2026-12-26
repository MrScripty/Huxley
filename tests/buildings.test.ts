import assert from 'node:assert/strict';
import test from 'node:test';
import type {Map as GLMap,MapGeoJSONFeature,FillExtrusionLayerSpecification} from 'maplibre-gl';
import {buildingLayer,buildingRoofLayer,buildingRoofBase,describeBuilding,eligibleBuilding,pickFeature,installBuildings,setBuildingsVisible,BUILDING_3D_MIN_ZOOM,BUILDING_FULL_HEIGHT_ZOOM} from '../src/buildings.ts';
import {finishImage,finishNames,finishId} from '../src/building-material.ts';
import {validateStyleMin,createPropertyExpression,latest} from '@maplibre/maplibre-gl-style-spec';
test('hide_3d parent outlines and invalid heights are not rendered as duplicate volumes',()=>{
 for(const hide_3d of [true,1,'1','true'])assert.equal(eligibleBuilding({hide_3d,render_height:12}),false);
 assert.equal(eligibleBuilding({render_height:12,render_min_height:13}),false);
 assert.equal(eligibleBuilding({render_height:12,render_min_height:4}),true);
 assert.equal(eligibleBuilding({render_height:0}),false);
 assert.deepEqual(buildingLayer('openmaptiles').filter,buildingRoofLayer('openmaptiles').filter);
});
test('unlabeled buildings are inspectable, overlapping POI does not steal extruded face or roof',()=>{
 const feature=(sourceLayer:string,id:string,properties:Record<string,unknown>)=>({sourceLayer,layer:{id},properties}) as unknown as MapGeoJSONFeature;
 const poi=feature('poi','poi',{name:'Shop'}),footprint=feature('building','building',{render_height:5}),face=feature('building','atlas-buildings',{render_height:7}),roof=feature('building','huxley-building-roofs',{render_height:7});
 assert.equal(pickFeature([poi,footprint,face]),face);assert.equal(pickFeature([poi,footprint]),footprint);
 assert.equal(pickFeature([poi,footprint,roof]),roof);
 assert.equal(describeBuilding(face.properties).title,'Mapped building footprint');assert.match(describeBuilding(face.properties).description,/not survey/);assert.match(describeBuilding(roof.properties).description,/not surveyed/);
});
const layers=[buildingLayer('openmaptiles'),buildingRoofLayer('openmaptiles')] as FillExtrusionLayerSpecification[];
function property(layer:FillExtrusionLayerSpecification,key:string,properties:Record<string,unknown>,zoom:number){
 const expression=createPropertyExpression(layer.paint![key as keyof typeof layer.paint],latest['paint_fill-extrusion'][key]);
 if(expression.result!=='success')throw Error('Invalid style expression');
 return expression.value.evaluate({zoom},{type:3,properties},{});
}
test('native wall and roof LOD, patterns, and geometry validate against installed MapLibre spec',()=>{
 for(const layer of layers)assert.equal(layer.minzoom,BUILDING_3D_MIN_ZOOM);
 assert.ok(BUILDING_FULL_HEIGHT_ZOOM>BUILDING_3D_MIN_ZOOM);
 assert.deepEqual(validateStyleMin({version:8,sources:{openmaptiles:{type:'vector',tiles:['https://example.invalid/{z}/{x}/{y}.pbf']}},layers}).map(e=>e.message),[]);
 for(const props of [{render_height:12},{render_height:14,render_min_height:9},{render_height:3.1,render_min_height:3.08}])
  for(const zoom of [14,14.7,15.5,20]){
   const f=Math.min(1,Math.max(0,(zoom-14)/1.5)),base=props.render_min_height??0,top=props.render_height;
   const wallBase=Number(property(layers[0],'fill-extrusion-base',props,zoom));
   const wallTop=Number(property(layers[0],'fill-extrusion-height',props,zoom));
   const roofBase=Number(property(layers[1],'fill-extrusion-base',props,zoom));
   const roofTop=Number(property(layers[1],'fill-extrusion-height',props,zoom));
   assert.equal(wallBase,base*f);
   assert.ok(Math.abs(roofTop-top*f)<1e-9);
   assert.ok(Math.abs(wallTop-buildingRoofBase(top,base)*f)<1e-9);assert.equal(wallTop,roofBase);
   assert.ok(wallBase<=wallTop&&roofBase<=roofTop);
  }
 assert.equal(String(property(layers[0],'fill-extrusion-pattern',{render_height:12,colour:'blue'},16)),finishId('wall-blue'));
 assert.equal(String(property(layers[0],'fill-extrusion-pattern',{render_height:16},16)),finishId('wall-grey'));
 assert.equal(String(property(layers[1],'fill-extrusion-pattern',{render_height:12,'roof:colour':'red'},16)),finishId('roof-rust'));
});
test('local native pattern images are bounded deterministic opaque surfaces with distinct palettes',()=>{
 const averages=new Set<string>();
 for(const name of finishNames){
  const a=finishImage(name),b=finishImage(name);assert.deepEqual(a,b);
  assert.equal(a.width,64);assert.equal(a.height,64);assert.equal(a.data.length,64*64*4);
  let sum=[0,0,0],min=255,max=0;
  for(let i=0;i<a.data.length;i+=4){
   assert.equal(a.data[i+3],255);
   for(let c=0;c<3;c++)sum[c]+=a.data[i+c];
   min=Math.min(min,a.data[i]);max=Math.max(max,a.data[i]);
  }
  assert.ok(max-min>2);averages.add(sum.map(x=>Math.round(x/4096)).join(','));
 }
 assert.equal(averages.size,finishNames.length);
});
test('disable duplicate provider extrusion and toggle both owned volumes together',()=>{
 const current:any[]=[{id:'building',source:'openmaptiles',type:'fill','source-layer':'building'},{id:'building-3d',source:'openmaptiles',type:'fill-extrusion','source-layer':'building'}];
 const writes:any[]=[],patterns=new Set();
 const m={getStyle:()=>({layers:current}),hasImage:(id:string)=>patterns.has(id),addImage:(id:string)=>patterns.add(id),addLayer:(l:any)=>current.push(l),getLayer:(id:string)=>current.find(l=>l.id===id),setLayoutProperty:(...args:any[])=>writes.push(args)} as unknown as GLMap;
 assert.ok(installBuildings(m,true));assert.equal(patterns.size,finishNames.length);
 assert.deepEqual(writes,[['building-3d','visibility','none'],['atlas-buildings','visibility','visible'],['huxley-building-roofs','visibility','visible']]);
 setBuildingsVisible(m,false);assert.deepEqual(writes.slice(-2),[['atlas-buildings','visibility','none'],['huxley-building-roofs','visibility','none']]);
});
