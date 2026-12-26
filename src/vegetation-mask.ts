import {vegetationMasks} from './vegetation-mask-data.ts';
export type ForestKind='woodland'|'mangrove';
export type HistoricalForestSampler=(p:readonly [number,number])=>ForestKind|null;
type Bounds={west:number;south:number;east:number;north:number};
type Tile=typeof vegetationMasks[number];
type Loaded={tile:Tile;packed:Uint8Array};
const WIDTH=1670,HEIGHT=1977,ORIGIN_X=13024380.422813008,ORIGIN_Y=1288857.1804959085;
const DEG=Math.PI/180,R=6378137;
export const forestSourceNotice='Historical fall-back: ESA WorldCover 2021 native 10 m forest/mangrove classes where loaded, otherwise dominant 100 m projected classes (CC BY 4.0). Tree geometry, spacing and positions are illustrative; current forest boundaries are unverified. No placement in unknown or nonforest cells unless independently mapped OSM woodland/mangrove.';
export function maskIndex(p:readonly [number,number]):{id:string;index:number}|null{
 const [x,y]=p;if(!Number.isFinite(x)||!Number.isFinite(y)||Math.abs(y)>=85)return null;
 const gx=Math.floor((R*x*DEG-ORIGIN_X)/100),gy=Math.floor((ORIGIN_Y-R*Math.log(Math.tan(Math.PI/4+y*DEG/2)))/100);
 if(gx<0||gy<0||gx>=WIDTH*2||gy>=HEIGHT*2)return null;
 return {id:Math.floor(gy/HEIGHT)+'-'+Math.floor(gx/WIDTH),index:(gy%HEIGHT)*WIDTH+gx%WIDTH};
}
export function packedClass(packed:Uint8Array,index:number):ForestKind|null{
 if(!Number.isInteger(index)||index<0||index>=WIDTH*HEIGHT||index>=packed.length*4)return null;
 const value=(packed[index>>>2]>>>((index&3)*2))&3;return value===1?'woodland':value===2?'mangrove':null;
}
const inverseY=(y:number)=>(2*Math.atan(Math.exp(y/R))-Math.PI/2)/DEG;
function intersects(tile:Tile,b:Bounds):boolean{
 const west=(ORIGIN_X+tile.col*WIDTH*100)/R/DEG,east=west+WIDTH*100/R/DEG;
 const north=inverseY(ORIGIN_Y-tile.row*HEIGHT*100),south=inverseY(ORIGIN_Y-(tile.row+1)*HEIGHT*100);
 return west<=b.east&&east>=b.west&&south<=b.north&&north>=b.south;
}
async function decode(tile:Tile):Promise<Uint8Array>{
 const encoded=await tile.load(),bytes=Uint8Array.from(atob(encoded),x=>x.charCodeAt(0));
 if(bytes.length!==tile.bytes)throw Error('Invalid compressed vegetation mask');
 const output=new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
 if(output.length!==tile.packedBytes)throw Error('Invalid vegetation mask size');
 return output;
}
/** Four independently lazy 2-bit tiles. Keep only current requested local bounds
 * in memory; a late promise cannot reintroduce an out-of-view mask. */
export function createHistoricalForest(changed:()=>void,loader:(tile:Tile)=>Promise<Uint8Array>=decode){
 const loaded=new Map<string,Loaded>(),pending=new Set<string>(),failed=new Set<string>();
 let desired=new Set<string>();
 return {
  query(p:readonly [number,number]):ForestKind|null{const at=maskIndex(p);if(!at)return null;const x=loaded.get(at.id);return x?packedClass(x.packed,at.index):null;},
  refresh(bounds:Bounds|null){
   desired=new Set(bounds?vegetationMasks.filter(t=>intersects(t,bounds)).map(t=>t.id):[]);
   for(const id of loaded.keys())if(!desired.has(id))loaded.delete(id);
   for(const id of failed)if(!desired.has(id))failed.delete(id);
   for(const tile of vegetationMasks)if(desired.has(tile.id)&&!loaded.has(tile.id)&&!pending.has(tile.id)&&!failed.has(tile.id)){
    pending.add(tile.id);
    loader(tile).then(packed=>{if(desired.has(tile.id)){loaded.set(tile.id,{tile,packed});changed();}},()=>{if(desired.has(tile.id)){failed.add(tile.id);changed();}}).finally(()=>pending.delete(tile.id));
   }
  },
  coverage(){return {ready:loaded.size,pending:pending.size,failed:failed.size};},
 };
}
