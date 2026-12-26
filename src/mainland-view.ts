import type {Map as GLMap} from 'maplibre-gl';
import type {FeatureCollection,Polygon,MultiPolygon,Position} from 'geojson';
const mainlandIds=['aborlan','bataraza','brooke-s-point','el-nido','narra','puerto-princesa','quezon','roxas','san-vicente','taytay','rizal','sofronio-espanola'];
type Bounds=[[number,number],[number,number]];
// Pinned from bundled simplified administrative-boundaries.geojson, largest polygon
// of each named municipality's mainland component. Source NAMRIA/PSA/OCHA (HDX).
// Exact generation checked in tests; approximate overview bounds, not legal coastline.
export const mainlandFallback:Bounds=[[117.173,8.330],[119.670,11.425]];
export const mainlandProbe={lng:118.7384,lat:9.7392}; // known public city, not an offshore midpoint
function area(r:Position[]){let a=0;for(let i=0,j=r.length-1;i<r.length;j=i++)a+=r[j][0]*r[i][1]-r[i][0]*r[j][1];return Math.abs(a)/2;}
export function mainlandBounds(data:FeatureCollection<Polygon|MultiPolygon,{id:string}>):Bounds{
 const seen=new Set<string>();let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
 for(const feature of data.features){
  if(!mainlandIds.includes(feature.properties.id))continue;
  const polygons=feature.geometry.type==='Polygon'?[feature.geometry.coordinates]:feature.geometry.coordinates;
  const largest=polygons.reduce<Position[][]|null>((best,p)=>!best||area(p[0])>area(best[0])?p:best,null);
  if(!largest)continue;
  for(const [x,y] of largest[0]){if(!Number.isFinite(x)||!Number.isFinite(y))throw Error('Invalid mainland boundary');minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);}
  seen.add(feature.properties.id);
 }
 if(seen.size!==mainlandIds.length)throw Error('Incomplete mainland overview geometry');
 return [[minX,minY],[maxX,maxY]];
}
/** North-up whole-mainland framing adapts to actual canvas aspect ratio. */
export function fitMainlandOverview(map:GLMap,bounds:Bounds=mainlandFallback,duration=0){
 const canvas=map.getCanvas(),pad=Math.max(24,Math.min(70,Math.floor(Math.min(canvas.clientWidth,canvas.clientHeight)*.08)));
 map.fitBounds(bounds,{padding:pad,bearing:0,pitch:0,duration,maxZoom:9});
}

/** Explicit destination selection jumps directly to the target. It avoids loading every intermediate
 * zoom/pitch level across a far flight and does not alter continuous manual navigation. */
export function jumpToDestination(map:GLMap,lng:number,lat:number,zoom:number){
 if(![lng,lat,zoom].every(Number.isFinite)||Math.abs(lng)>180||Math.abs(lat)>85||zoom<0||zoom>22)throw Error('Invalid destination');
 map.stop();
 map.jumpTo({center:[lng,lat],zoom,pitch:42});
}
