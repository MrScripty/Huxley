import {loadDemTile,mercatorTile,tileCellLngLat,type DemTile} from '../hazards/dem';
import {assembleMosaic,type DemMosaic} from './mosaic';
/** Loads at most nine z12 tiles only on explicit request; serial chunks bound concurrency. */
export async function loadDemMosaic(point:{lng:number;lat:number},signal:AbortSignal):Promise<DemMosaic>{
 if(point.lng<116||point.lng>122||point.lat<7||point.lat>14)throw Error('Select a point in the Palawan region');
 const a=mercatorTile(point.lng,point.lat,12);
 const center=await loadDemTile(point.lng,point.lat,a.z,signal);
 const tiles:(DemTile|null)[]=Array(9).fill(null);tiles[4]=center;
 const ids=[0,1,2,3,5,6,7,8];
 for(let k=0;k<ids.length;k+=2){
  await Promise.all(ids.slice(k,k+2).map(async i=>{signal.throwIfAborted();
   const p=tileCellLngLat(a.x+i%3-1,a.y+Math.floor(i/3)-1,a.z,127.5,127.5);
   try{tiles[i]=await loadDemTile(p.lng,p.lat,a.z,signal);}catch(e){signal.throwIfAborted();tiles[i]=null;}
  }));
 }
 return assembleMosaic(tiles,center);
}
