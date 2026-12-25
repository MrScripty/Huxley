// All distances and heights are metres; rows increase southward, columns eastward.
// DEM elevations are relative to the provider's datum, not necessarily local tide datum.
export interface TerrainGrid {
  width: number;
  height: number;
  cellWidthM: number;
  cellHeightM: number;
  /** row-major, missing elevations represented by NaN */
  elevationM: Float64Array;
}
export type Cell = { col: number; row: number };
export type FloodClass = 0 | 1 | 2 | 3;
// 0 above level, 1 connected to an explicit water seed, 2 below but not reached, 3 missing
function validate(g: TerrainGrid): void {
  if (!Number.isSafeInteger(g.width) || !Number.isSafeInteger(g.height) ||
      g.width<1 || g.height<1 || g.elevationM.length!==g.width*g.height ||
      !Number.isFinite(g.cellWidthM) || !Number.isFinite(g.cellHeightM) ||
      g.cellWidthM<=0 || g.cellHeightM<=0) throw new Error('Invalid DEM grid');
}
export function cellIndex(g: TerrainGrid,c: Cell): number {
  if(!Number.isInteger(c.col)||!Number.isInteger(c.row)||c.col<0||c.row<0||c.col>=g.width||c.row>=g.height)
    throw new Error('Cell outside DEM grid');
  return c.row*g.width+c.col;
}
/** Static flood screening; connectivity is 4-neighbour to explicit, verified ocean/water source cells.
 * No ocean determination from z<=0, no automatic boundary seeds, and no water dynamics. */
export function connectedFlood(g: TerrainGrid,levelM:number,seeds:readonly Cell[]) {
  validate(g);
  if(!Number.isFinite(levelM)) throw new Error('Invalid water level');
  const status=new Uint8Array(g.elevationM.length), queue=new Int32Array(status.length);
  let head=0,tail=0,unknown=0;
  for(let i=0;i<status.length;i++){
    const z=g.elevationM[i]; if(!Number.isFinite(z)){status[i]=3;unknown++;}else status[i]=z<=levelM?2:0;
  }
  for(const seed of seeds){
    const i=cellIndex(g,seed);
    if(status[i]!==2&&status[i]!==1)throw new Error('Water seed is missing or above the selected level');
    if(status[i]===2){status[i]=1;queue[tail++]=i;}
  }
  if(tail===0)throw new Error('At least one confirmed water seed is required');
  function visit(i:number){if(status[i]===2){status[i]=1;queue[tail++]=i;}}
  while(head<tail){const i=queue[head++],x=i%g.width,y=Math.floor(i/g.width);
    if(x>0)visit(i-1);if(x+1<g.width)visit(i+1);
    if(y>0)visit(i-g.width);if(y+1<g.height)visit(i+g.width);
  }
  let unreached=0;for(const v of status)if(v===2)unreached++;
  const area=g.cellWidthM*g.cellHeightM;
  return {status,connectedCells:tail,connectedAreaM2:tail*area,unreachedCells:unreached,unknownCells:unknown};
}
/** Local surface slope and steepest downhill aspect (degrees clockwise from true north).
 * Requires four neighbours; no interpolation or default value for absent terrain. */
export function slopeAspect(g:TerrainGrid,c:Cell):{slopeDeg:number;aspectDeg:number|null}|null {
  validate(g);const i=cellIndex(g,c);
  if(c.col===0||c.col===g.width-1||c.row===0||c.row===g.height-1)return null;
  const [z,e,w,n,s]=[i,i+1,i-1,i-g.width,i+g.width].map(j=>g.elevationM[j]);
  if(![z,e,w,n,s].every(Number.isFinite))return null;
  const dx=(e-w)/(2*g.cellWidthM),dy=(n-s)/(2*g.cellHeightM),mag=Math.hypot(dx,dy);
  return {slopeDeg:Math.atan(mag)*180/Math.PI,aspectDeg:mag===0?null:(Math.atan2(-dx,-dy)*180/Math.PI+360)%360};
}
/** Bounded horizon: maximum elevation angle along an approximate rounded-cell ray.
 * Quantifies nearby terrain occlusion only; missing cells or grid boundary imply incomplete coverage. */
export function terrainHorizon(g:TerrainGrid,c:Cell,azimuthDeg:number,maxDistanceM:number) {
  validate(g);const i=cellIndex(g,c),z0=g.elevationM[i];
  if(!Number.isFinite(z0)||!Number.isFinite(azimuthDeg)||!(maxDistanceM>0)||!Number.isFinite(maxDistanceM))return null;
  const a=azimuthDeg*Math.PI/180, step=Math.min(g.cellWidthM,g.cellHeightM)/2;
  if(maxDistanceM/step>10000)throw new Error('Requested horizon exceeds sampling budget');
  let angle=-90,samples=0,coverageComplete=true,previous=i;
  for(let d=step;d<=maxDistanceM;d+=step){
    const col=c.col+Math.round(d*Math.sin(a)/g.cellWidthM),row=c.row-Math.round(d*Math.cos(a)/g.cellHeightM);
    if(col<0||col>=g.width||row<0||row>=g.height){coverageComplete=false;break;}
    const idx=row*g.width+col;if(idx===previous)continue;previous=idx;
    const z=g.elevationM[idx];if(!Number.isFinite(z)){coverageComplete=false;continue;}
    const distance=Math.hypot((col-c.col)*g.cellWidthM,(row-c.row)*g.cellHeightM);
    if(distance>maxDistanceM)continue;
    angle=Math.max(angle,Math.atan2(z-z0,distance)*180/Math.PI);samples++;
  }
  if(samples===0)return null;
  return {angleDeg:angle,samples,coverageComplete};
}
export type SunPosition = {elevation:number;azimuth:number};
/** Normalized direct-beam geometry for a local surface, not irradiance or photovoltaic yield. */
export function sunlightFactor(g:TerrainGrid,c:Cell,sun:SunPosition,maxDistanceM:number) {
  if(!Number.isFinite(sun.elevation)||!Number.isFinite(sun.azimuth)||sun.elevation < -90||sun.elevation > 90)
    throw new Error('Invalid sun geometry');
  if(sun.elevation<=0)return {factor:0,coverageComplete:true,reason:'night' as const};
  const slope=slopeAspect(g,c), horizon=terrainHorizon(g,c,sun.azimuth,maxDistanceM);
  if(!slope||!horizon)return {factor:null,coverageComplete:false,reason:'missing' as const};
  if(horizon.angleDeg>=sun.elevation)return {factor:0,coverageComplete:horizon.coverageComplete,reason:'terrain-shadow' as const};
  const r=Math.PI/180, alt=sun.elevation*r, beta=slope.slopeDeg*r;
  const aspect=(slope.aspectDeg??0)*r, az=sun.azimuth*r;
  const incidence=Math.sin(alt)*Math.cos(beta)+Math.cos(alt)*Math.sin(beta)*Math.cos(az-aspect);
  return {factor:Math.max(0,Math.min(1,incidence)),coverageComplete:horizon.coverageComplete,
    reason:horizon.coverageComplete?'clear-ray' as const:'unconfirmed-clear-ray' as const};
}
