/** Closed-domain shallow, friction-dominated water redistribution, NOT operational flood prediction.
 * Cell elevations and depths in m; time in s; volume in m³; roughness Manning n in s/m^(1/3).
 * Face-normal Manning flux, regularized near zero slope; no inertial momentum, no source calibration.
 */
export type HydraulicGrid={width:number;height:number;dx:number;dy:number;bedM:Float64Array};
export type HydraulicScenario={durationS:number;maxStepS:number;roughness:number;rainMmPerHour:number;initialDepthM:Float64Array;maxSteps?:number};
export type HydraulicResult={depthM:Float64Array;elapsedS:number;steps:number;complete:boolean;initialVolumeM3:number;rainVolumeM3:number;finalVolumeM3:number;massResidualM3:number;unknownCells:number;maxDepthM:number;wetAreaM2:number};
// A fixed dimensionless regularization bounds the near-flat face conductance.
export const MIN_SLOPE=1e-6;
export const HYDRAULIC_MAX_CELLS=4096;
const MAX_STEPS=20000;
export const hydraulicAssumptions='Closed-boundary, uniform-rain, no-loss diffusive-wave scenario. Manning roughness is assumed, not observed; unknown DEM cells are impermeable in this model. Excludes tides, drainage infrastructure, soil losses, inertia, rapid floods and external inflow/outflow. Not a forecast or engineering/safety decision tool.';
function validate(g:HydraulicGrid,s:HydraulicScenario){
 const size=g.width*g.height,limit=s.maxSteps??MAX_STEPS;
 if(!Number.isSafeInteger(g.width)||!Number.isSafeInteger(g.height)||g.width<1||g.height<1||size>HYDRAULIC_MAX_CELLS||g.bedM.length!==size||s.initialDepthM.length!==size||![g.dx,g.dy,s.durationS,s.maxStepS,s.roughness,s.rainMmPerHour].every(Number.isFinite)||g.dx<1||g.dy<1||g.dx>10000||g.dy>10000||s.durationS<=0||s.durationS>86400||s.maxStepS<=0||s.maxStepS>60||s.roughness<.01||s.roughness>.3||s.rainMmPerHour<0||s.rainMmPerHour>1000||!Number.isSafeInteger(limit)||limit<1||limit>MAX_STEPS)throw Error('Invalid or over-budget hydraulic scenario');
 for(let i=0;i<size;i++)if(Number.isFinite(g.bedM[i])?Math.abs(g.bedM[i])>20000||!Number.isFinite(s.initialDepthM[i])||s.initialDepthM[i]<0||s.initialDepthM[i]>100 : !Number.isNaN(g.bedM[i])||!Number.isNaN(s.initialDepthM[i]))throw Error('Invalid hydraulic cell or depth; unknown cells must be NaN');
}
/** Darcy-style regularization of the Manning magnitude, q = h^(5/3)/n * slope / sqrt(max(|slope|, MIN_SLOPE)).
 * Upstream depth above the higher bed at the shared face prevents leakage across a dry sill.
 */
function faceConductance(etaA:number,etaB:number,bedA:number,bedB:number,normalLength:number,faceWidth:number,n:number){
 const delta=etaA-etaB;if(delta===0)return 0;
 const donorEta=Math.max(etaA,etaB),faceDepth=Math.max(0,donorEta-Math.max(bedA,bedB));
 if(faceDepth===0)return 0;
 return faceWidth*Math.pow(faceDepth,5/3)/(n*normalLength*Math.sqrt(Math.max(Math.abs(delta)/normalLength,MIN_SLOPE)));
}
/** Time-adaptive, two-point finite-volume update. Each face volume is subtracted/added exactly once.
 * Global conductance bound ensures explicit convex surface update for frozen conductances (before rain);
 * separate outgoing-volume bound prevents dry/steep-cell negative depth. No clipping-induced mass creation.
 */
export function runHydraulicScenario(g:HydraulicGrid,s:HydraulicScenario):HydraulicResult {
 validate(g,s);
 const size=g.width*g.height,A=g.dx*g.dy,depth=Float64Array.from(s.initialDepthM),eta=new Float64Array(size),conductance=new Float64Array(size),out=new Float64Array(size),change=new Float64Array(size),east=new Float64Array(size),south=new Float64Array(size);
 const rainRate=s.rainMmPerHour/3.6e6;
 let wetCells=0,unknownCells=0,initialVolumeM3=0,rainVolumeM3=0,elapsedS=0,steps=0;
 for(let i=0;i<size;i++)if(Number.isFinite(g.bedM[i])){wetCells++;initialVolumeM3+=depth[i]*A;}else unknownCells++;
 if(!wetCells)throw Error('No known hydraulic terrain');
 const limit=s.maxSteps??MAX_STEPS;
 while(elapsedS<s.durationS&&steps<limit){
  conductance.fill(0);out.fill(0);change.fill(0);east.fill(0);south.fill(0);
  for(let i=0;i<size;i++)eta[i]=g.bedM[i]+depth[i];
  const setupFace=(i:number,j:number,d:number,w:number)=>{
   if(!Number.isFinite(eta[i])||!Number.isFinite(eta[j]))return 0;
   const K=faceConductance(eta[i],eta[j],g.bedM[i],g.bedM[j],d,w,s.roughness),q=K*(eta[i]-eta[j]);
   conductance[i]+=K;conductance[j]+=K;if(q>0)out[i]+=q;else out[j]-=q;return q;
  };
  for(let i=0;i<size;i++){if(i%g.width+1<g.width)east[i]=setupFace(i,i+1,g.dx,g.dy);if(i+g.width<size)south[i]=setupFace(i,i+g.width,g.dy,g.dx);}
  let dt=Math.min(s.maxStepS,s.durationS-elapsedS);
  for(let i=0;i<size;i++)if(Number.isFinite(depth[i])){
   if(conductance[i]>0)dt=Math.min(dt,.45*A/conductance[i]);
   if(out[i]>0)dt=Math.min(dt,.45*A*depth[i]/out[i]);
  }
  if(!Number.isFinite(dt)||dt<=1e-10||elapsedS+dt===elapsedS)break;
  const transfer=(i:number,j:number,q:number)=>{const dh=q*dt/A;change[i]-=dh;change[j]+=dh;};
  for(let i=0;i<size;i++){if(east[i]!==0)transfer(i,i+1,east[i]);if(south[i]!==0)transfer(i,i+g.width,south[i]);}
  for(let i=0;i<size;i++)if(Number.isFinite(depth[i])){depth[i]+=change[i]+rainRate*dt;if(!Number.isFinite(depth[i])||depth[i]<0)throw Error('Hydraulic update lost depth positivity');}
  rainVolumeM3+=rainRate*dt*A*wetCells;elapsedS+=dt;steps++;
 }
 let finalVolumeM3=0,maxDepthM=0,wetAreaM2=0;
 for(const h of depth)if(Number.isFinite(h)){finalVolumeM3+=h*A;maxDepthM=Math.max(maxDepthM,h);if(h>0)wetAreaM2+=A;}
 return {depthM:depth,elapsedS,steps,complete:elapsedS>=s.durationS,initialVolumeM3,rainVolumeM3,finalVolumeM3,massResidualM3:finalVolumeM3-initialVolumeM3-rainVolumeM3,unknownCells,maxDepthM,wetAreaM2};
}
