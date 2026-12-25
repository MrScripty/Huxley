import type {Map as GLMap,MapGeoJSONFeature} from 'maplibre-gl';
const SOURCE='huxley-administrative',FILL='huxley-administrative-fill',LINE='huxley-administrative-line';
export type AdministrativeSelection={id:string;name:string;population:number|null};
export function installAdministrativeOverlay(map:GLMap,onSelect:(a:AdministrativeSelection)=>void,onStatus:(message:string)=>void){
 let loading:Promise<void>|undefined, enabled=false;
 async function load(){
  const [geoResp,statsResp]=await Promise.all(['administrative-boundaries.geojson','socioeconomic.json'].map(p=>fetch(new URL('data/'+p,document.baseURI))));
  if(!geoResp.ok||!statsResp.ok)throw Error('Dataset response unavailable');
  const data=await geoResp.json(),stats=await statsResp.json();
  if(data.type!=='FeatureCollection'||!Array.isArray(data.features)||!Array.isArray(stats.population?.areas))throw Error('Invalid administrative data');
  const values=new Map<string,number>(stats.population.areas.map((a:{id:string;value:number})=>[a.id,a.value]));
  for(const f of data.features)f.properties.population=values.get(f.properties.id)??null;
  map.addSource(SOURCE,{type:'geojson',data,attribution:'NAMRIA, Philippine Statistics Authority and OCHA Philippines/HDX · CC BY 3.0 IGO · simplified by Huxley'});
  const before=map.getStyle().layers?.find(l=>l.type==='symbol')?.id;
  map.addLayer({id:FILL,type:'fill',source:SOURCE,paint:{'fill-color':['case',['==',['get','population'],null],'#8e9899',['interpolate',['linear'],['coalesce',['get','population'],0],0,'#d5ead7',30000,'#a8dba0',100000,'#4e9d78',350000,'#215954']],'fill-opacity':.4}},before);
  map.addLayer({id:LINE,type:'line',source:SOURCE,paint:{'line-color':'#eff3c0','line-width':1}},before);
  map.on('click',FILL,e=>{const f=e.features?.[0];if(!f)return;const p=f.properties;onSelect({id:String(p.id),name:String(p.sourceName),population:typeof p.population==='number'?p.population:null});});
 }
 return async(value:boolean)=>{
  enabled=value;
  if(value&&!map.getSource(SOURCE)){loading??=load().catch(e=>{loading=undefined;throw e;});try{await loading}catch(e){onStatus('Administrative overlay unavailable: '+String(e));return;}}
  for(const id of [FILL,LINE])if(map.getLayer(id))map.setLayoutProperty(id,'visibility',enabled?'visible':'none');
  onStatus(enabled?'23 simplified areas, 2024 population counts (not density). Kalayaan absent from source. Not legal boundaries.':'Administrative overlay disabled.');
 };
}
