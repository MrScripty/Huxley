import {loadDemTile,mercatorTile,type DemTile} from './hazards/dem';
import type {Point} from './geo';
/** Explicit loaded-tile cache: MapLibre uses a flat placeholder for missing tiles.
 * A null sample means unknown, not zero. Use actual decoded nearest DEM pixel. */
export class DemSampler {
 private cache=new Map<string,DemTile>();
 private pending=new Map<string,Promise<DemTile|null>>();
 private failure=new Map<string,number>();
 constructor(private changed:()=>void,private zoom=12,private maxTiles=12){}
 sample(p:Point):number|null{
  let address;try{address=mercatorTile(p.lng,p.lat,this.zoom)}catch{return null}
  const key=address.x+':'+address.y;
  const tile=this.cache.get(key);
  if(tile){const h=tile.grid.elevationM[address.row*tile.grid.width+address.col];this.cache.delete(key);this.cache.set(key,tile);return Number.isFinite(h)?h:null;}
  if(!this.pending.has(key)&&(this.failure.get(key)??0)<Date.now()&&this.pending.size<2){
   const task=loadDemTile(p.lng,p.lat,this.zoom,AbortSignal.timeout(15000)).then(t=>{
    this.cache.set(key,t);while(this.cache.size>this.maxTiles)this.cache.delete(this.cache.keys().next().value!);
    this.failure.delete(key);return t;
   },()=>{this.failure.set(key,Date.now()+15000);while(this.failure.size>24)this.failure.delete(this.failure.keys().next().value!);return null;}).finally(()=>{this.pending.delete(key);this.changed();});
   this.pending.set(key,task);
  }
  return null;
 }
}
