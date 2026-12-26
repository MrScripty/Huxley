import type {Map as GLMap,MapGeoJSONFeature,LayerSpecification,FillExtrusionLayerSpecification} from 'maplibre-gl';
import {buildingMaterialNotice,finishId,finishImage,finishNames} from './building-material.ts';
export const BUILDING_LAYER_ID='atlas-buildings';
export const BUILDING_ROOF_LAYER_ID='huxley-building-roofs';
export const BUILDING_3D_MIN_ZOOM=14;
export const BUILDING_FULL_HEIGHT_ZOOM=15.5;
type Props=Record<string,unknown>|null|undefined;
export function eligibleBuilding(properties:Props):boolean{
 if(!properties)return false;
 const hidden=properties.hide_3d;
 if(hidden===true||hidden===1||hidden==='1'||hidden==='true')return false;
 const h=properties.render_height,b=properties.render_min_height;
 if(typeof h!=='number'||!Number.isFinite(h)||h<=0)return false;
 return b===undefined||b===null||(typeof b==='number'&&Number.isFinite(b)&&b>=0&&b<h);
}
export function describeBuilding(props:Props):{title:string;description:string}{
 const name=typeof props?.name==='string'&&props.name.trim()?props.name:'Mapped building footprint';
 if(!eligibleBuilding(props))return {title:name,description:'OpenStreetMap/OpenMapTiles footprint; usable 3D height not available or parent outline intentionally excluded.'};
 const h=props!.render_height as number,b=typeof props!.render_min_height==='number'?props!.render_min_height:0;
 return {title:name,description:'Provider rendering height '+h.toFixed(1)+' m · base '+b.toFixed(1)+' m · may be inferred/default, not survey measurements. '+buildingMaterialNotice};
}
export function pickFeature(features:readonly MapGeoJSONFeature[]):MapGeoJSONFeature|undefined{
 // Both native extrusion surfaces refer to the original building feature.
 return features.find(f=>f.layer.id===BUILDING_LAYER_ID||f.layer.id===BUILDING_ROOF_LAYER_ID)
  ??features.find(f=>f.sourceLayer==='building')
  ??features.find(f=>f.properties?.name||f.properties?.class||f.properties?.type);
}
type Expr=import('maplibre-gl').ExpressionSpecification;
const height:Expr=['to-number',['get','render_height'],0];
const base:Expr=['to-number',['get','render_min_height'],0];
const capBottom:Expr=['-',height,['min',.24,['*',['-',height,base],.08]]];
export function buildingRoofBase(top:number,bottom:number):number {
 return top-Math.min(.24,(top-bottom)*.08);
}
const filter:Expr=['all',['!', ['in',['to-string',['get','hide_3d']],['literal',['1','true']]]],['>',height,0],['>=',base,0],['<',base,height]];
const palette:Expr=['downcase',['to-string',['coalesce',['get','colour'],['get','color'],'']]];
const wallPattern:Expr=['match',palette,
 ['white','#ffffff','beige','#f5f5dc','cream'],finishId('wall-cream'),
 ['grey','gray','#808080','#a0a0a0'],finishId('wall-grey'),
 ['red','#ff0000','brown','#a52a2a'],finishId('wall-red'),
 ['blue','#0000ff'],finishId('wall-blue'),
 ['green','#008000'],finishId('wall-green'),
 ['case',['>=',height,13],finishId('wall-grey'),['>=',height,7],finishId('wall-sand'),finishId('wall-cream')]];
const roofTag:Expr=['downcase',['to-string',['coalesce',['get','roof:colour'],['get','roof_colour'],'']]];
const roofPattern:Expr=['match',roofTag,
 ['red','#ff0000','brown','#a52a2a'],finishId('roof-rust'),
 ['black','#000000','grey','gray','#808080'],finishId('roof-dark'),
 ['white','#ffffff','silver'],finishId('roof-light'),
 ['case',['>=',height,13],finishId('roof-concrete'),['>=',height,7],finishId('roof-dark'),finishId('roof-light')]];
function gradual(y:Expr):Expr {
 return ['interpolate',['linear'],['zoom'],BUILDING_3D_MIN_ZOOM,0,BUILDING_FULL_HEIGHT_ZOOM,y];
}
function extrusion(source:string,id:string,low:Expr,high:Expr,pattern:Expr):FillExtrusionLayerSpecification{
 return {id,source,'source-layer':'building',type:'fill-extrusion',minzoom:BUILDING_3D_MIN_ZOOM,filter,
  paint:{
   'fill-extrusion-pattern':pattern,
   // Both wall and roof use existing native directional light and ground gradient.
   'fill-extrusion-vertical-gradient':true,
   'fill-extrusion-height':gradual(high),
   'fill-extrusion-base':gradual(low),
   'fill-extrusion-opacity':['interpolate',['linear'],['zoom'],BUILDING_3D_MIN_ZOOM,0,BUILDING_FULL_HEIGHT_ZOOM,1]}};
}
export function buildingLayer(source:string):LayerSpecification{
 return extrusion(source,BUILDING_LAYER_ID,base,capBottom,wallPattern);
}
export function buildingRoofLayer(source:string):LayerSpecification{
 // A thin, flat decorative finish occupies the existing provider volume;
 // never add to the original height, footprint or imply a surveyed roof form.
 return extrusion(source,BUILDING_ROOF_LAYER_ID,capBottom,height,roofPattern);
}
export function setBuildingsVisible(map:GLMap,visible:boolean):void {
 for(const id of [BUILDING_LAYER_ID,BUILDING_ROOF_LAYER_ID])if(map.getLayer(id))map.setLayoutProperty(id,'visibility',visible?'visible':'none');
}
export function installBuildings(map:GLMap,visible=true):boolean {
 const layers=[...(map.getStyle().layers??[])];
 const building=layers.find(l=>'source-layer' in l&&l['source-layer']==='building'&&l.type==='fill');
 if(!building||!('source' in building)||typeof building.source!=='string')return false;
 for(const name of finishNames){const id=finishId(name);if(!map.hasImage(id))map.addImage(id,finishImage(name),{pixelRatio:1});}
 const before=layers.find(l=>l.type==='symbol')?.id;
 map.addLayer(buildingLayer(building.source),before);map.addLayer(buildingRoofLayer(building.source),before);
 // Liberty already includes a separate building-3d layer. Leaving it visible
 // would draw coincident duplicate geometry (and defeat the existing toggle).
 for(const layer of layers)if(layer.type==='fill-extrusion'&&layer.source===building.source&&layer['source-layer']==='building')map.setLayoutProperty(layer.id,'visibility','none');
 setBuildingsVisible(map,visible);return true;
}
