import type {Map as GLMap,MapGeoJSONFeature} from 'maplibre-gl';
import type {FeatureCollection,Polygon,MultiPolygon} from 'geojson';
const SOURCE='huxley-administrative',FILL='huxley-administrative-fill',LINE='huxley-administrative-line';
export type AdministrativeSelection={id:string;name:string;population:number|null;asOf:string;scope:'municipality'|'highly-urbanized-city'};
type JoinProperties={id:string;psgc10:string;sourceName:string;officialName:string;population:number|null;asOf:string;scope:'municipality'|'highly-urbanized-city'};
type JoinedGeometry=FeatureCollection<Polygon|MultiPolygon,JoinProperties>;
type PopulationArea={id:string;name:string;level:string;value:number;sourceId:string;parentId?:string};
type CodeArea={id:string;psgc10:string;level:string;parentId?:string};
type GeoPayload=FeatureCollection<Polygon|MultiPolygon,{id:string;psgc10:string;sourceName:string}>;
type CensusPayload={schemaVersion:number;population:{asOf:string;areas:PopulationArea[]};sources:{id:string}[]};
type CodePayload={schemaVersion:number;administrativeUnits:CodeArea[]};
function uniqueById<T extends {id:string}>(rows:readonly T[]):Map<string,T>{
 const index=new Map<string,T>();
 for(const row of rows){if(typeof row?.id!=='string'||!row.id||index.has(row.id))throw Error('Invalid or duplicate administrative ID');index.set(row.id,row);}
 return index;
}
/** Atomic checked join; never fill a polygon from unrelated or ambiguous census geography. */
export function joinAdministrativePopulation(geometry:GeoPayload,census:CensusPayload,crosswalk:CodePayload):{geometry:JoinedGeometry;missing:string[];asOf:string}{
 if(geometry?.type!=='FeatureCollection'||!Array.isArray(geometry.features)||census?.schemaVersion!==1||!Array.isArray(census.population?.areas)||!Array.isArray(census.sources)||crosswalk?.schemaVersion!==1||!Array.isArray(crosswalk.administrativeUnits)||!/^\d{4}-\d{2}-\d{2}$/.test(census.population.asOf))throw Error('Invalid administrative data');
 const stats=uniqueById(census.population.areas), codes=uniqueById(crosswalk.administrativeUnits), sources=new Set(census.sources.map(s=>s.id));
 const seen=new Set<string>();
 const features:JoinedGeometry['features']=geometry.features.map(f=>{
  const p=f.properties;
  if(!p||typeof p.id!=='string'||seen.has(p.id)||!['Polygon','MultiPolygon'].includes(f.geometry?.type)||!Array.isArray(f.geometry.coordinates)||!f.geometry.coordinates.length)throw Error('Invalid or duplicate administrative geometry');
  seen.add(p.id);
  const row=stats.get(p.id), code=codes.get(p.id);
  if(!row||!code||code.psgc10!==p.psgc10||!/^\d{10}$/.test(code.psgc10)||row.level!==code.level||!sources.has(row.sourceId)||typeof row.name!=='string'||!row.name)throw Error('Administrative population or PSGC join mismatch: '+p.id);
  if(row.level==='municipality'){if(row.parentId!=='palawan-province'||code.parentId!==row.parentId)throw Error('Municipality scope mismatch: '+p.id);}
  else if(row.level==='highly-urbanized-city'){if(row.id!=='puerto-princesa'||row.parentId||code.parentId||code.psgc10!=='1731500000')throw Error('Independent city scope mismatch');}
  else throw Error('Aggregate or unsupported reporting geography: '+p.id);
  const scope=row.level==='municipality'?'municipality':'highly-urbanized-city';
  return {type:'Feature',geometry:f.geometry,properties:{id:p.id,psgc10:p.psgc10,sourceName:p.sourceName,officialName:row.name,population:typeof row.value==='number'&&Number.isSafeInteger(row.value)&&row.value>=0?row.value:null,asOf:census.population.asOf,scope}};
 });
 if(!features.length)throw Error('Administrative geometry empty');
 const missing=[...stats.values()].filter(p=>['municipality','highly-urbanized-city'].includes(p.level)&&!seen.has(p.id)).map(p=>p.name);
 return {geometry:{type:'FeatureCollection',features},missing,asOf:census.population.asOf};
}
export function administrativeSelection(properties:Record<string,unknown>|null|undefined):AdministrativeSelection|null{
 if(!properties||typeof properties.id!=='string'||typeof properties.officialName!=='string'||typeof properties.asOf!=='string'||(properties.scope!=='municipality'&&properties.scope!=='highly-urbanized-city'))return null;
 return {id:properties.id,name:properties.officialName,population:typeof properties.population==='number'&&Number.isSafeInteger(properties.population)&&properties.population>=0?properties.population:null,asOf:properties.asOf,scope:properties.scope};
}
export function installAdministrativeOverlay(map:GLMap,onSelect:(a:AdministrativeSelection)=>void,onStatus:(message:string)=>void){
 let loading:Promise<void>|undefined, enabled=false, readyNote='';
 async function load(){
  const [geoResp,statsResp,codeResp]=await Promise.all(['administrative-boundaries.geojson','socioeconomic.json','administrative-crosswalk.json'].map(p=>fetch(new URL('data/'+p,document.baseURI))));
  if(!geoResp.ok||!statsResp.ok||!codeResp.ok)throw Error('Dataset response unavailable');
  const joined=joinAdministrativePopulation(await geoResp.json(),await statsResp.json(),await codeResp.json());
  readyNote=joined.geometry.features.length+' simplified areas, population counts as of '+joined.asOf+' (not density). '+(joined.missing.length?'No source polygon: '+joined.missing.join(', ')+'. ':'')+'Puerto Princesa HUC is separate from the statistical province. Not legal boundaries.';
  map.addSource(SOURCE,{type:'geojson',data:joined.geometry,attribution:'NAMRIA, Philippine Statistics Authority and OCHA Philippines/HDX · CC BY 3.0 IGO · simplified by Huxley'});
  const before=map.getStyle().layers?.find(l=>l.type==='symbol')?.id;
  map.addLayer({id:FILL,type:'fill',source:SOURCE,paint:{'fill-color':['case',['==',['get','population'],null],'#8e9899',['interpolate',['linear'],['coalesce',['get','population'],0],0,'#d5ead7',30000,'#a8dba0',100000,'#4e9d78',350000,'#215954']],'fill-opacity':.4}},before);
  map.addLayer({id:LINE,type:'line',source:SOURCE,paint:{'line-color':'#eff3c0','line-width':1}},before);
  map.on('click',FILL,e=>{const selected=administrativeSelection(e.features?.[0]?.properties);if(selected)onSelect(selected);});
 }
 return async(value:boolean)=>{
  enabled=value;
  if(value&&!map.getSource(SOURCE)){loading??=load().catch(e=>{loading=undefined;throw e;});try{await loading}catch(e){onStatus('Administrative overlay unavailable: '+String(e));return;}}
  for(const id of [FILL,LINE])if(map.getLayer(id))map.setLayoutProperty(id,'visibility',enabled?'visible':'none');
  onStatus(enabled?readyNote:'Administrative overlay disabled.');
 };
}
