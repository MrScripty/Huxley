import type {TerrainGrid} from './terrain';
const TILE_SIZE=256, R=6378137, MAX_LAT=85.05112878;
export const DEM_SOURCE='https://registry.opendata.aws/terrain-tiles/';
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
export interface DemTile { grid:TerrainGrid; x:number;y:number;z:number; centerCell:{col:number;row:number};source:string;retrievedAt:string; }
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
      centerCell:{col:address.col,row:address.row},source,retrievedAt:new Date().toISOString()};
  }finally{bitmap.close();}
}
