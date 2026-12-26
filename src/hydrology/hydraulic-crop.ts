import type {HydraulicGrid} from './diffusive-wave';
/** Bounded native-sample crop; no averaging which would hide sills or nodata. */
export function cropHydraulicGrid(elevationM:Float64Array,width:number,height:number,dx:number,dy:number,col:number,row:number,size=32){
 if(![width,height,col,row,size].every(Number.isSafeInteger)||size<1||size>64||width<size||height<size||elevationM.length!==width*height||col<0||col>=width||row<0||row>=height)throw Error('Invalid hydraulic crop');
 const x0=Math.max(0,Math.min(width-size,col-Math.floor(size/2))),y0=Math.max(0,Math.min(height-size,row-Math.floor(size/2))),bedM=new Float64Array(size*size);
 for(let y=0;y<size;y++)bedM.set(elevationM.subarray((y+y0)*width+x0,(y+y0)*width+x0+size),y*size);
 const grid:HydraulicGrid={width:size,height:size,dx,dy,bedM};
 return {grid,x0,y0,initialDepthM:Float64Array.from(bedM,z=>Number.isFinite(z)?0:NaN)};
}
