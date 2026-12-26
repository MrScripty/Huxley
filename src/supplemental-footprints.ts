import type {Map as GLMap,LineLayerSpecification,FillExtrusionLayerSpecification} from 'maplibre-gl';
import type {FeatureCollection,Polygon,MultiPolygon} from 'geojson';
export const supplementalBounds=[118.7334,9.7342,118.7434,9.7442] as const;
export const supplementalSource='huxley-supplemental-footprints-source',supplementalOutline='huxley-supplemental-footprints-outline',supplementalVolume='huxley-supplemental-footprints-volume';
export const assumedHeightM=4;
export const supplementalNotice='1,857 additional candidate footprints (1,211 Google Open Buildings; 646 Microsoft ML Buildings), 143,273 m² mapped footprint area, in a small Puerto Princesa pilot. Overture 2026-12-16.0; ODbL 1.0. Model-derived geometry, not confirmed extant buildings. No measured heights or roof shapes. Optional volumes are uniformly assumed 4 m, not survey data. No collision, solar or flood analysis changes. Default provider buildings remain distinct.';
type Props={source:'Google Open Buildings'|'Microsoft ML Buildings';maxOsmOverlap:number;areaM2:number};
export function parseSupplementalFootprints(raw:unknown){
 const d=raw as FeatureCollection<Polygon|MultiPolygon,Props>&{metadata?:{release:string;bounds:number[];license:string;count:number;areaM2:number;sourceCounts:Record<string,number>}};
 if(!d||d.type!=='FeatureCollection'||!Array.isArray(d.features)||d.features.length!==1857||d.metadata?.count!==1857||d.metadata.release!=='2026-12-16.0'||d.metadata.license!=='ODbL-1.0'||JSON.stringify(d.metadata.bounds)!==JSON.stringify(supplementalBounds))throw Error('Unexpected supplemental footprint dataset');
 const ids=new Set<string>(),geometry=new Set<string>();let google=0,microsoft=0,area=0;
 for(const f of d.features){const p=f.properties,g=f.geometry;
 if(f.type!=='Feature'||typeof f.id!=='string'||ids.has(f.id)||!p||!g||(g.type!=='Polygon'&&g.type!=='MultiPolygon')||!Number.isFinite(p.maxOsmOverlap)||p.maxOsmOverlap<0||p.maxOsmOverlap>=.1||!Number.isFinite(p.areaM2)||p.areaM2<5||p.areaM2>100000)throw Error('Invalid supplemental feature');
 ids.add(f.id);const key=JSON.stringify(g);if(geometry.has(key))throw Error('Duplicate supplemental geometry');geometry.add(key);
 if(p.source==='Google Open Buildings')google++;else if(p.source==='Microsoft ML Buildings')microsoft++;else throw Error('Unknown footprint provenance');area+=p.areaM2;
 for(const polygon of g.type==='Polygon'?[g.coordinates]:g.coordinates){if(!polygon.length)throw Error('Empty polygon');for(const ring of polygon){if(ring.length<4||ring.some(v=>v.length!==2||!v.every(Number.isFinite)||v[0]<=supplementalBounds[0]||v[0]>=supplementalBounds[2]||v[1]<=supplementalBounds[1]||v[1]>=supplementalBounds[3])||ring[0].some((x,i)=>x!==ring.at(-1)![i]))throw Error('Invalid bounded footprint')}}
 }
 if(google!==1211||microsoft!==646||Math.abs(area-143273.44)>.01||Math.abs(d.metadata.areaM2-area)>.01)throw Error('Unexpected footprint totals');
 return d;
}
const colors=['match',['get','source'],'Google Open Buildings','#38e2db','#ffbf63'] as const;
export function supplementOutlineLayer():LineLayerSpecification{return {id:supplementalOutline,source:supplementalSource,type:'line',minzoom:13,paint:{'line-color':colors as unknown as import('maplibre-gl').ExpressionSpecification,'line-width':2.2,'line-opacity':.95}}}
export function supplementVolumeLayer():FillExtrusionLayerSpecification{return {id:supplementalVolume,source:supplementalSource,type:'fill-extrusion',minzoom:15,paint:{'fill-extrusion-height':assumedHeightM,'fill-extrusion-base':0,'fill-extrusion-color':colors as unknown as import('maplibre-gl').ExpressionSpecification,'fill-extrusion-opacity':.72,'fill-extrusion-vertical-gradient':true}}}
async function loadDefault(){const r=await fetch(new URL('data/ppc-supplemental-footprints.geojson.gz',document.baseURI));if(!r.ok||!r.body)throw Error('Footprint file unavailable');const stream=r.body.pipeThrough(new DecompressionStream('gzip'));return new Response(stream).json()}
export function installSupplementalFootprints(map:GLMap,write:(text:string)=>void,load=loadDefault){
 let epoch=0,desired=false,volumes=false,loaded:ReturnType<typeof parseSupplementalFootprints>|undefined;
 function remove(){for(const layer of [supplementalOutline,supplementalVolume])if(map.getLayer(layer))map.removeLayer(layer);if(map.getSource(supplementalSource))map.removeSource(supplementalSource)}
 async function set(on:boolean,volume:boolean){desired=on;volumes=volume;const token=++epoch;
 if(!on){remove();write('Supplemental footprint overlay off (default).');return}
 write('Loading optional source footprint candidates…');
 try{const data=loaded??parseSupplementalFootprints(await load());if(token!==epoch||!desired)return;loaded=data;
 remove();const before=map.getStyle().layers?.find(x=>x.type==='symbol')?.id;
 map.addSource(supplementalSource,{type:'geojson',data,attribution:'© Overture Maps Foundation · Google Open Buildings · Microsoft ML Buildings · ODbL 1.0'});
 if(volumes)map.addLayer(supplementVolumeLayer(),before);map.addLayer(supplementOutlineLayer(),before);
 write('1,857 source candidate footprints · '+(volumes?'illustrative uniform 4 m volumes (not measured heights)':'outlines only')+' · Puerto Princesa zoom 13+; volumes zoom 15+.');
 }catch{if(token!==epoch)return;remove();write('Supplemental footprint source unavailable; default provider buildings unchanged.')}
 }
 return {set};
}
