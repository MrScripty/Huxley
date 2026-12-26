// @ts-ignore Node strip-types tests require the explicit source extension; Vite resolves it.
import {overlayBefore,repairOverlays} from './overlay-order.ts';
import type {Map as GLMap} from 'maplibre-gl';
import {worldCoverTiles} from './worldcover-100m-data.ts';
export const WORLDCOVER_ID='huxley-worldcover-2021';
export const worldCoverInfo={
  title:'ESA WorldCover 2021 · regional preview',
  detail:'Satellite-derived 2021 land-cover classification, native 10 m source aggregated by dominant class into 100 m Web Mercator cells (about 98–99 m on the ground here). Covers 117°E–120.000373°E, 7.999942°N–11.5°N; not all outlying islands. Mixed-cell minority classes may be hidden. Transparent areas are unclassified. Not current conditions, parcel boundaries or individual trees.',
  date:'2021',
  license:'CC BY 4.0',
  licenseUrl:'https://creativecommons.org/licenses/by/4.0/',
  source:'https://doi.org/10.5281/zenodo.7254221',
  attribution:'© ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium',
  coordinates:[[117,11.5],[120.00037304895919,11.5],[120.00037304895919,7.999941550456787],[117,7.999052]] as [[number,number],[number,number],[number,number],[number,number]],
  legend:[['#006400','Tree cover'],['#FFBB22','Shrubland'],['#FFFF4C','Grassland'],['#F096FF','Cropland'],['#FA0000','Built-up'],['#B4B4B4','Bare / sparse'],['#F0F0F0','Snow / ice'],['#0064C8','Permanent water'],['#0096A0','Herbaceous wetlands'],['#00CF75','Mangroves'],['#FAE6A0','Moss / lichen']]
} as const;
/** Keep visible map credit and actionable license with the existing legend.
 * Image sources do not expose a portable attribution field in the style spec. */
export function appendWorldCoverCredit(legend:HTMLElement){
 const p=document.createElement('p');p.className='muted';p.textContent=worldCoverInfo.detail+' '+worldCoverInfo.attribution+' · ';legend.append(p);
 for(const [label,url] of [['Dataset DOI',worldCoverInfo.source],[worldCoverInfo.license,worldCoverInfo.licenseUrl]]){if(p.lastChild?.nodeName==='A')p.append(document.createTextNode(' · '));const link=document.createElement('a');link.textContent=label;link.href=url;link.target='_blank';link.rel='noopener noreferrer';p.append(link);}
}
type Tile=typeof worldCoverTiles[number];
const tiles=worldCoverTiles;
const idFor=(t:Tile)=>WORLDCOVER_ID+'-'+t.id;
const coordinates=(t:Tile)=>t.coordinates.map(c=>[...c]) as [[number,number],[number,number],[number,number],[number,number]];
/** On-demand, bounded textures; viewport changes remove inactive layers. */
export function installWorldCover(map:GLMap,writeStatus:(message:string)=>void=()=>{}):(enabled:boolean)=>void {
 let enabled=false,epoch=0;
 const inflight=new Map<string,number>(),failed=new Set<string>();
 const detach=(t:Tile)=>{const id=idFor(t);if(map.getLayer(id))map.removeLayer(id);if(map.getSource(id))map.removeSource(id);};
 const intersects=(t:Tile)=>{const b=map.getBounds();return t.coordinates[0][0]<=b.getEast()&&t.coordinates[1][0]>=b.getWest()&&t.coordinates[2][1]<=b.getNorth()&&t.coordinates[0][1]>=b.getSouth();};
 async function add(t:Tile,token:number){
  const id=idFor(t);if(map.getSource(id)||inflight.get(id)===token||failed.has(id))return;inflight.set(id,token);
  try{
   const image=await t.image();
   if(!enabled||epoch!==token||!intersects(t)||map.getSource(id))return;
   map.addSource(id,{type:'image',url:image,coordinates:coordinates(t)});
   const before=overlayBefore(map.getStyle().layers??[],id as `${typeof WORLDCOVER_ID}-${string}`);
   map.addLayer({id,source:id,type:'raster',paint:{'raster-opacity':['interpolate',['linear'],['zoom'],8,.72,12,.65,16,.35],'raster-resampling':'nearest','raster-fade-duration':0}},before);repairOverlays(map);
  }catch{if(enabled&&epoch===token){failed.add(id);detach(t);writeStatus('WorldCover tile '+t.id+' unavailable; disable/re-enable to retry.');}}finally{if(inflight.get(id)===token)inflight.delete(id);}
 }
 function refresh(){if(!enabled)return;for(const t of tiles){if(intersects(t))void add(t,epoch);else detach(t);}}
 map.on('moveend',refresh);
 map.on('error',e=>{if(enabled&&'sourceId' in e&&typeof e.sourceId==='string'&&e.sourceId.startsWith(WORLDCOVER_ID+'-'))writeStatus('WorldCover image could not be displayed; disable/re-enable to retry.');});
 return next=>{if(next===enabled)return;enabled=next;epoch++;failed.clear();if(!enabled){for(const t of tiles)detach(t);writeStatus('');return;}writeStatus('');refresh();};
}
