import type {TerrainGrid,Cell} from '../hazards/terrain';

/** Strict downslope D8 directions. Flat cells and closed pits terminate; no artificial sink fill. */
export function flowDirections(g:TerrainGrid):Int32Array {
 if(g.elevationM.length!==g.width*g.height||g.width<1||g.height<1||!Number.isFinite(g.cellWidthM)||!Number.isFinite(g.cellHeightM)||g.cellWidthM<=0||g.cellHeightM<=0)throw Error('Invalid terrain grid');
 const dir=new Int32Array(g.elevationM.length).fill(-1);
 for(let i=0;i<dir.length;i++){
  const z=g.elevationM[i];if(!Number.isFinite(z)){dir[i]=-2;continue;}
  const x=i%g.width,y=Math.floor(i/g.width);let best=0;
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
   if(dx===0&&dy===0||x+dx<0||x+dx>=g.width||y+dy<0||y+dy>=g.height)continue;
   const j=i+dy*g.width+dx,h=g.elevationM[j];if(!Number.isFinite(h))continue;
   const slope=(z-h)/Math.hypot(dx*g.cellWidthM,dy*g.cellHeightM);
   if(slope>best){best=slope;dir[i]=j;}
  }
 } return dir;
}
/** Delineate only cells that demonstrably descend to a selected outlet in the supplied DEM.
 * This deliberately does not estimate full watershed boundaries across unresolved flats, pits or missing data. */
export function contributingArea(g:TerrainGrid,outlet:Cell){
 if(!Number.isInteger(outlet.col)||!Number.isInteger(outlet.row)||outlet.col<0||outlet.row<0||outlet.col>=g.width||outlet.row>=g.height)throw Error('Outlet outside grid');
 const index=outlet.row*g.width+outlet.col;if(!Number.isFinite(g.elevationM[index]))throw Error('Outlet elevation unavailable');
 const dir=flowDirections(g),queue=new Int32Array(dir.length),mask=new Uint8Array(dir.length);
 let head=0,tail=1,boundaryCells=0,unknownAdjacent=false;queue[0]=index;mask[index]=1;
 while(head<tail){const i=queue[head++],x=i%g.width,y=Math.floor(i/g.width);
  if(x===0||y===0||x===g.width-1||y===g.height-1)boundaryCells++;
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
   if(dx===0&&dy===0||x+dx<0||x+dx>=g.width||y+dy<0||y+dy>=g.height)continue;
   const j=i+dy*g.width+dx;if(dir[j]===-2)unknownAdjacent=true;
   if(dir[j]===i&&!mask[j]){queue[tail++]=j;mask[j]=1;}
  }
 }
 return {mask,cells:tail,areaM2:tail*g.cellWidthM*g.cellHeightM,boundaryCells,unknownAdjacent,directions:dir};
}
/** Parameterized bulk runoff-volume sensitivity. No routing, peak flow, infiltration model or flood depth. */
export function runoffVolumeM3(areaM2:number,rainMm:number,coefficient:number){
 if(![areaM2,rainMm,coefficient].every(Number.isFinite)||areaM2<0||rainMm<0||coefficient<0||coefficient>1)throw Error('Invalid runoff volume inputs');
 return areaM2*rainMm/1000*coefficient;
}
