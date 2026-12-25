import type {Cell} from './terrain';
/** Capture only the user's scenario interpretation, not verified water data or tide levels. */
export type SeedAssumption=Readonly<{tile:string;col:number;row:number;levelM:number}>;
export function seedAssumption(tile:{x:number;y:number;z:number},seed:Cell,levelM:number):SeedAssumption{
 if(!Number.isInteger(seed.col)||!Number.isInteger(seed.row)||seed.col<0||seed.col>255||seed.row<0||seed.row>255||!Number.isFinite(levelM)||levelM< -5||levelM>50)throw Error('Invalid coastal scenario');
 return {tile:`${tile.z}/${tile.x}/${tile.y}`,col:seed.col,row:seed.row,levelM};
}
export function assumptionMatches(a:SeedAssumption|undefined,b:SeedAssumption):boolean{
 return !!a&&a.tile===b.tile&&a.col===b.col&&a.row===b.row&&a.levelM===b.levelM;
}
