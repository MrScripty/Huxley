import type {Map as GLMap,FillExtrusionLayerSpecification} from 'maplibre-gl';
import type {FeatureCollection,Polygon,MultiPolygon} from 'geojson';
export const alternateLayer='huxley-historical-building-height';
export const historicalBounds:[number,number,number,number]=[118.7334,9.7342,118.7434,9.7442];
const alternateSource='huxley-historical-building-height-source';
export const pilotNotice='Optional Google Open Buildings 2.5D 2023 model heights in a bounded Puerto Princesa pilot. This separate display hides the provider 3D layer; 342 of 1,380 candidate footprints met source-coverage and geometry checks. Unmatched buildings are omitted from this comparison, not absent in reality. These estimates are not surveys or current observations. Switch off to restore normal provider buildings everywhere.';
export type HistoricalBuilding={providerHeight:number;providerBase:number;estimate:number;validCells:number;totalCells:number};
export function parseHeightAlternatives(raw:unknown){
 if(!raw||typeof raw!=='object')throw Error('Invalid historical height data');
 const d=raw as FeatureCollection<Polygon|MultiPolygon,HistoricalBuilding>&{metadata?:{schemaVersion:number;bounds:number[];counts:{qualified:number;inside:number}}};
 if(d.type!=='FeatureCollection'||!Array.isArray(d.features)||!d.features.length||d.features.length>3000||d.metadata?.schemaVersion!==1||JSON.stringify(d.metadata.bounds)!==JSON.stringify(historicalBounds)||d.metadata.counts.qualified!==d.features.length)throw Error('Invalid historical height collection');
 const seen=new Set<string>();
 for(const f of d.features){
  const p=f.properties,g=f.geometry;
  if(f.type!=='Feature'||!p||!g||g.type!=='Polygon'&&g.type!=='MultiPolygon'||!Number.isFinite(p.providerHeight)||p.providerHeight<=0||p.providerBase!==0||!Number.isFinite(p.estimate)||p.estimate<1||p.estimate>100||!Number.isSafeInteger(p.validCells)||!Number.isSafeInteger(p.totalCells)||p.validCells<3||p.totalCells<p.validCells||p.validCells/p.totalCells<.6)throw Error('Invalid historical height feature');
  const polygons=g.type==='Polygon'?[g.coordinates]:g.coordinates;
  for(const polygon of polygons){if(!polygon.length)throw Error('Empty historical footprint');for(const ring of polygon){
   if(ring.length<4||ring.some(pos=>pos.length!==2||!pos.every(Number.isFinite)||pos[0]<historicalBounds[0]||pos[0]>historicalBounds[2]||pos[1]<historicalBounds[1]||pos[1]>historicalBounds[3])||ring[0].some((x,i)=>x!==ring.at(-1)![i]))throw Error('Invalid historical footprint');
  }}
  const key=JSON.stringify(g);if(seen.has(key))throw Error('Duplicate historical footprint');seen.add(key);
 }
 return d;
}
export function historicalBuildingLayer():FillExtrusionLayerSpecification{
 return {id:alternateLayer,source:alternateSource,type:'fill-extrusion',minzoom:15,
 paint:{'fill-extrusion-height':['get','estimate'],'fill-extrusion-base':0,'fill-extrusion-color':['interpolate',['linear'],['get','estimate'],1,'#d3c2a3',8,'#b78560',25,'#72514b',100,'#52413d'],'fill-extrusion-vertical-gradient':true,'fill-extrusion-opacity':1}};
}
export function describeHistoricalHeight(p:HistoricalBuilding){
 return 'Displayed 2023 model height '+p.estimate.toFixed(1)+' m · provider rendering height '+p.providerHeight.toFixed(1)+' m · '+p.validCells+'/'+p.totalCells+' supported source cells · Google Open Buildings 2.5D, not surveyed or current.';
}
export function installHistoricalHeightMode(map:GLMap,normal:(visible:boolean)=>void,write:(s:string)=>void,load=async()=>{const r=await fetch(new URL('data/ppc-building-height-alternatives.geojson',document.baseURI));if(!r.ok)throw Error('HTTP '+r.status);return r.json();},onExit:()=>void=()=>{}){
 let requested=false,active=false,providerVisible=true,epoch=0,loaded:ReturnType<typeof parseHeightAlternatives>|undefined;
 function restore(){if(map.getLayer(alternateLayer))map.removeLayer(alternateLayer);if(map.getSource(alternateSource))map.removeSource(alternateSource);active=false;normal(providerVisible);}
 function visibility(on:boolean){providerVisible=on;if(active){map.setLayoutProperty(alternateLayer,'visibility',on?'visible':'none');write(on?'342 of 1380 candidate footprints qualified; provider 3D hidden in the comparison, unmatched footprints omitted. Exit pilot or switch off to restore normal buildings.':'Historical comparison active, but 3D buildings are hidden by the buildings toggle. Enable 3D buildings to show the qualified estimates.');}else normal(on);}
 function inside(){const center=map.getCenter();return center.lng>=historicalBounds[0]&&center.lng<=historicalBounds[2]&&center.lat>=historicalBounds[1]&&center.lat<=historicalBounds[3]&&map.getZoom()>=15;}
 map.on('moveend',()=>{if(active&&!inside()){requested=false;epoch++;restore();onExit();write('Left historical pilot; provider rendering heights restored.');}});
 async function setMode(on:boolean){
  requested=on;const token=++epoch;
  if(!on){restore();write('Provider rendering heights (default).');return;}
  write('Loading bounded historical model comparison…');
  try{
   const data=loaded??parseHeightAlternatives(await load());if(epoch!==token||!requested)return;loaded=data;
   if(!inside()){requested=false;onExit();write('Choose Puerto Princesa and zoom to 15 or closer before enabling the historical pilot. Provider heights retained.');return;}
   const before=map.getStyle().layers?.find(l=>l.type==='symbol')?.id;
   map.addSource(alternateSource,{type:'geojson',data,attribution:'Google Open Buildings 2.5D (2023) · OpenStreetMap contributors / OpenFreeMap footprint snapshot · combined derived dataset ODbL 1.0'});
   map.addLayer(historicalBuildingLayer(),before);
   normal(false);active=true;visibility(providerVisible);

  }catch(error){if(epoch===token){requested=false;restore();onExit();write('Historical model unavailable; provider heights restored. '+String(error));}}
 }
 return {setMode,visibility};
}
