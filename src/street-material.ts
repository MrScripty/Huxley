import type {Map as GLMap,LineLayerSpecification} from 'maplibre-gl';
export const streetMaterialNotice='Illustrative street materials and nominal visual road widths on mapped centerlines; pavement, width, lane count and accessibility are not measured. Overview and flight retain the original map styling.';
// Approximate visual presentation only. At latitude 10° one world pixel is ~0.0735 m at z20.
const nominalWidth=['match',['get','class'],'motorway',9,'trunk',8,'primary',7,'secondary',6,'tertiary',5.5,'minor',4.5,'service',3,'track',2.8,'path',1.25,'pedestrian',2.5,3];
const colors=['match',['get','surface'],['unpaved','gravel','dirt','ground','earth','sand','compacted'],'#94836d',['asphalt','paved'],'#606568',['concrete','paving_stones','sett'],'#92918b',['match',['get','class'],['track','path'],'#96866f','pedestrian','#92918b','#777976']];
const width=(casing:boolean)=>{
 const nominal=casing?['+',nominalWidth,.35]:nominalWidth;
 const at20=['*',nominal,13.6];
 return ['interpolate',['exponential',2],['zoom'],14,['/',at20,64],20,at20,22,['*',at20,4]];
};
// Match Liberty surface road paint layers only: bridges/tunnels/rail remain intact.
export function streetPaint(layer:LineLayerSpecification):Record<string,unknown>|null{
 if(layer.source!=='openmaptiles'||layer['source-layer']!=='transportation'||!layer.id.startsWith('road_')||layer.id.includes('rail'))return null;
 if(layer.id.includes('path_pedestrian')||layer.id.includes('motorway')||layer.id.includes('service_track')||layer.id.includes('link')||layer.id.includes('minor')||layer.id.includes('secondary_tertiary')||layer.id.includes('trunk_primary')){
  // Existing filter still controls geometry and class. No additional lane, edge or structure.
  const casing=layer.id.endsWith('_casing');
  return {'line-color':casing?'#55554f':colors,'line-width':width(casing)};
 }
 return null;
}
/** Restore the precise provider paints, not estimated defaults. Layer visibility and
 * all geographic geometry are left alone. The renderer only changes existing
 * surface road line colors and widths while walking/driving. */
export function installStreetMaterial(map:GLMap){
 const records=(map.getStyle().layers??[]).flatMap(layer=>{
  if(layer.type!=='line')return [];
  const values=streetPaint(layer);if(!values)return [];
  const original:Record<string,unknown>={};
  for(const key of Object.keys(values))original[key]=map.getPaintProperty(layer.id,key);
  return [{id:layer.id,original,values}];
 });
 let active=false;
 return (enabled:boolean):number=>{
  if(active!==enabled){
   for(const record of records)if(map.getLayer(record.id))for(const [key,value] of Object.entries(enabled?record.values:record.original))map.setPaintProperty(record.id,key,value);
   active=enabled;
  }
  return enabled?records.filter(record=>map.getLayer(record.id)).length:0;
 };
}
