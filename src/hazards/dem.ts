import type {TerrainGrid} from './terrain';
const TILE_SIZE=256, R=6378137, MAX_LAT=85.05112878;
export const DEM_SOURCE='https://registry.opendata.aws/terrain-tiles/';
export const DEM_CREDIT='Mapzen Terrain Tiles · AWS Open Data Registry · SRTM/GMTED2010 courtesy of the U.S. Geological Survey';
export const DEM_SOURCE_TERMS='https://github.com/tilezen/joerd/blob/master/docs/attribution.md';
export const DEM_DATUM_LIMIT='Composite provider elevation; per-pixel source/vertical datum and local tidal datum are not independently established.';
/** Source header lists contributors to a whole tile, not a per-pixel source assignment.
 * Missing CORS-exposed headers remain unknown, never inferred from coordinates. */
export function readDemProvenance(headers:Pick<Headers,'get'>) {
 const raw=headers.get('x-amz-meta-x-imagery-sources')??headers.get('x-imagery-sources');
 const sources=raw?.split(',').map(v=>v.trim()).filter(Boolean).slice(0,100)??[];
 return {contributingSources:sources.length?sources:null,headerStatus:sources.length?'provided' as const:'unknown' as const,verticalDatum:DEM_DATUM_LIMIT};
}
export type DemProvenance=ReturnType<typeof readDemProvenance>;
export function demProvenanceLabel(provenance?:DemProvenance):string {
 return provenance?.contributingSources?.length
  ? `Tile contributor header: ${provenance.contributingSources.join(', ')}. ${DEM_DATUM_LIMIT}`
  : `Contributor header unavailable. ${DEM_DATUM_LIMIT}`;
}
export const decodeTerrarium=(r:number,g:number,b:number)=>r*256+g+b/256-32768;
export const decodeTerrainPixel=(r:number,g:number,b:number,a:number)=>a===255?decodeTerrarium(r,g,b):NaN;
export function mercatorTile(lng:number,lat:number,z:number){
  if(!Number.isFinite(lng)||!Number.isFinite(lat)||Math.abs(lat)>MAX_LAT||lng< -180||lng>=180||!Number.isInteger(z)||z<0||z>15)throw new Error('Invalid DEM tile coordinate');
  const n=2**z,phi=lat*Math.PI/180;
  const px=(lng+180)/360*n*TILE_SIZE, py=(1-Math.asinh(Math.tan(phi))/Math.PI)/2*n*TILE_SIZE;
  return {x:Math.floor(px/TILE_SIZE),y:Math.floor(py/TILE_SIZE),z,col:Math.min(255,Math.floor(px%256)),row:Math.min(255,Math.floor(py%256))};
}
export function tileCellLngLat(x:number,y:number,z:number,col:number,row:number){
  const n=2**z*TILE_SIZE;
  const lng=(x*TILE_SIZE+col+0.5)/n*360-180;
  const lat=Math.atan(Math.sinh(Math.PI*(1-2*(y*TILE_SIZE+row+0.5)/n)))*180/Math.PI;
  return {lng,lat};
}
export interface DemTile { grid:TerrainGrid; x:number;y:number;z:number; centerCell:{col:number;row:number};source:string;retrievedAt:string;provenance?:DemProvenance; }
export async function loadDemTile(lng:number,lat:number,z=12,signal?:AbortSignal):Promise<DemTile>{
  const address=mercatorTile(lng,lat,z);
  const source=`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${address.z}/${address.x}/${address.y}.png`;
  const response=await fetch(source,{signal});if(!response.ok)throw new Error('Terrain tile HTTP '+response.status);
  const bitmap=await createImageBitmap(await response.blob());const canvas=document.createElement('canvas');canvas.width=TILE_SIZE;canvas.height=TILE_SIZE;
  try{
    if(bitmap.width!==TILE_SIZE||bitmap.height!==TILE_SIZE)throw new Error('Unexpected terrain tile dimensions');
    const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)throw new Error('Canvas unavailable');
    ctx.drawImage(bitmap,0,0);
    const data=ctx.getImageData(0,0,TILE_SIZE,TILE_SIZE).data, elevationM=new Float64Array(TILE_SIZE*TILE_SIZE);
    for(let i=0;i<elevationM.length;i++)elevationM[i]=decodeTerrainPixel(data[i*4],data[i*4+1],data[i*4+2],data[i*4+3]);
    const center=tileCellLngLat(address.x,address.y,z,127.5,127.5);
    const scale=2*Math.PI*R*Math.cos(center.lat*Math.PI/180)/(2**z*TILE_SIZE);
    return {grid:{width:TILE_SIZE,height:TILE_SIZE,cellWidthM:scale,cellHeightM:scale,elevationM},x:address.x,y:address.y,z,
      centerCell:{col:address.col,row:address.row},source,retrievedAt:new Date().toISOString(),provenance:readDemProvenance(response.headers)};
  }finally{bitmap.close();}
}
