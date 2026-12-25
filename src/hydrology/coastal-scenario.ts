import type {Cell,TerrainGrid} from '../hazards/terrain';
/** Explicit confirmation of the seed: tied to one grid cell and never inferred from elevation. */
export function validateCoastalSeed(grid:TerrainGrid,seed:Cell,confirmed:boolean,levelM:number):void{
 if(!confirmed)throw Error('Confirm that the seed is a real connected sea/water source at the selected reference level');
 if(!Number.isFinite(levelM)||levelM< -5||levelM>50)throw Error('Water level must be between −5 and 50 m above DEM datum');
 if(!Number.isInteger(seed.col)||!Number.isInteger(seed.row)||seed.col<0||seed.col>=grid.width||seed.row<0||seed.row>=grid.height)throw Error('Invalid coastal seed cell');
 const z=grid.elevationM[seed.row*grid.width+seed.col];
 if(!Number.isFinite(z)||z>levelM)throw Error('The confirmed seed is missing or above the selected water level');
}
export type CoastalCounts={connectedAreaM2:number;connectedCells:number;unreachedCells:number;unknownCells:number};
/** Report visible screen only, with an explicit label that connected area includes existing water. */
export function coastalSummary(r:CoastalCounts):string{
 return `Connected area including existing water ≈ ${(r.connectedAreaM2/1e6).toFixed(2)} km² (${r.connectedCells} cells); low but not reached ${r.unreachedCells}; unknown ${r.unknownCells} cells.`;
}
