import type {Map as GLMap,MapGeoJSONFeature,LayerSpecification} from 'maplibre-gl';
export const BUILDING_LAYER_ID='atlas-buildings';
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
 return {title:name,description:'Provider rendering height '+h.toFixed(1)+' m · base '+b.toFixed(1)+' m · may be inferred/default, not survey measurements.'};
}
export function pickFeature(features:readonly MapGeoJSONFeature[]):MapGeoJSONFeature|undefined{
 // The renderer's visible 3D building face takes precedence over adjacent POIs.
 return features.find(f=>f.layer.id===BUILDING_LAYER_ID)
  ??features.find(f=>f.sourceLayer==='building')
  ??features.find(f=>f.properties?.name||f.properties?.class||f.properties?.type);
}
export function buildingLayer(source:string):LayerSpecification{
 return {id:BUILDING_LAYER_ID,source,'source-layer':'building',type:'fill-extrusion',minzoom:BUILDING_3D_MIN_ZOOM,
  filter:['all',['!', ['in',['to-string',['get','hide_3d']],['literal',['1','true']]]],['>', ['to-number',['get','render_height'],0],0],
   ['>=',['to-number',['get','render_min_height'],0],0],
   ['<',['to-number',['get','render_min_height'],0],['to-number',['get','render_height'],0]]],
  paint:{'fill-extrusion-color':['to-color',['get','colour'],'#d0c7b8'],
   // Interpolate both base and top together: suspended mapped parts do not invert while transitioning.
   'fill-extrusion-height':['interpolate',['linear'],['zoom'],BUILDING_3D_MIN_ZOOM,0,BUILDING_FULL_HEIGHT_ZOOM,['to-number',['get','render_height'],0]],
   'fill-extrusion-base':['interpolate',['linear'],['zoom'],BUILDING_3D_MIN_ZOOM,0,BUILDING_FULL_HEIGHT_ZOOM,['to-number',['get','render_min_height'],0]],
   'fill-extrusion-opacity':['interpolate',['linear'],['zoom'],BUILDING_3D_MIN_ZOOM,0,BUILDING_FULL_HEIGHT_ZOOM,.92]}};
}
export function installBuildings(map:GLMap,visible=true):boolean {
 const building=map.getStyle().layers?.find(l=>'source-layer' in l&&l['source-layer']==='building'&&l.type==='fill');
 if(!building||!('source' in building)||typeof building.source!=='string')return false;
 map.addLayer(buildingLayer(building.source),map.getStyle().layers?.find(l=>l.type==='symbol')?.id);
 map.setLayoutProperty(BUILDING_LAYER_ID,'visibility',visible?'visible':'none');return true;
}
