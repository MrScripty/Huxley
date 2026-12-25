import type {DemTile} from '../hazards/dem';
import type {TerrainGrid,Cell} from '../hazards/terrain.ts';
export interface DemMosaic {
 grid:TerrainGrid;
 x:number;y:number;z:number;
 outlet:Cell;
 sources:string[];
 missing:string[];
 retrievedAt:string;
}
/** Assemble nine tiles in their exact Mercator pixel positions. Missing neighbors remain NaN,
 * never extrapolated. The center provider spacing is approximate across the mosaic. */
export function assembleMosaic(tiles:readonly (DemTile|null)[],center:DemTile):DemMosaic{
 if(tiles.length!==9||tiles[4]!==center||center.grid.width!==256||center.grid.height!==256)throw Error('Invalid mosaic center');
 const width=768,height=768,elevationM=new Float64Array(width*height).fill(NaN),sources:string[]=[],missing:string[]=[];
 tiles.forEach((t,i)=>{
  const col=i%3,row=Math.floor(i/3),tx=center.x+col-1,ty=center.y+row-1;
  if(!t){missing.push(`${center.z}/${tx}/${ty}`);return;}
  if(t.x!==tx||t.y!==ty||t.z!==center.z||t.grid.width!==256||t.grid.height!==256||t.grid.elevationM.length!==65536)throw Error('Mosaic tile coordinate mismatch');
  sources.push(t.source);
  for(let y=0;y<256;y++)elevationM.set(t.grid.elevationM.subarray(y*256,(y+1)*256),(row*256+y)*width+col*256);
 });
 return {grid:{width,height,cellWidthM:center.grid.cellWidthM,cellHeightM:center.grid.cellHeightM,elevationM},x:center.x-1,y:center.y-1,z:center.z,
 outlet:{row:center.centerCell.row+256,col:center.centerCell.col+256},sources,missing,retrievedAt:new Date().toISOString()};
}
