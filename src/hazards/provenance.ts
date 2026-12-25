/** Web Mercator nominal ground sample spacing at a latitude, not source accuracy. */
export function demSampleSpacingM(latitude:number,zoom:number):number {
 if(!Number.isFinite(latitude)||Math.abs(latitude)>85.05112878||!Number.isInteger(zoom)||zoom<0||zoom>15)throw Error('Invalid DEM coordinates');
 return 2*Math.PI*6378137*Math.cos(latitude*Math.PI/180)/(256*2**zoom);
}
export function sameProbe(a:{lng:number;lat:number},b:{lng:number;lat:number}):boolean {
 return a.lng===b.lng&&a.lat===b.lat;
}
/** Presentation precision does not imply known positional or vertical accuracy. */
export function displayDemElevation(value:number|null):string {
 return value===null||!Number.isFinite(value)?'Unavailable':'≈ '+Math.round(value)+' m';
}
