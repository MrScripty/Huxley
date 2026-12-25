import type {Cell} from './terrain';
export type Coordinate=[number,number];
/** Pixel EDGE coordinates (not pixel centers), north-west to south-west clockwise. */
export function floodTileCorners(x:number,y:number,z:number):[Coordinate,Coordinate,Coordinate,Coordinate]{
 if(!Number.isInteger(z)||z<0||z>15||!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||x>=2**z||y>=2**z)throw Error('Invalid tile index');
 const n=2**z;
 const edge=(a:number,b:number):Coordinate=>[a/n*360-180,Math.atan(Math.sinh(Math.PI*(1-2*b/n)))*180/Math.PI];
 return [edge(x,y),edge(x+1,y),edge(x+1,y+1),edge(x,y+1)];
}
export const FLOOD_PALETTE:Readonly<Record<number,readonly[number,number,number,number]>>={0:[0,0,0,0],1:[37,138,240,190],2:[245,190,50,210],3:[85,85,85,225]};
export function floodRaster(status:Uint8Array,width:number,height:number):Uint8ClampedArray{
 if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||status.length!==width*height)throw Error('Invalid flood raster size');
 const pixels=new Uint8ClampedArray(status.length*4);for(let i=0;i<status.length;i++){const color=FLOOD_PALETTE[status[i]];if(!color)throw Error('Unrecognized flood class');pixels.set(color,i*4);}return pixels;
}
export function seedPixelCenter(x:number,y:number,z:number,c:Cell):Coordinate{
 floodTileCorners(x,y,z);
 if(!Number.isInteger(c.row)||!Number.isInteger(c.col)||c.row<0||c.row>255||c.col<0||c.col>255)throw Error('Invalid seed cell');
 const n=256*2**z;
 return [(x*256+c.col+.5)/n*360-180,Math.atan(Math.sinh(Math.PI*(1-2*(y*256+c.row+.5)/n)))*180/Math.PI];
}
