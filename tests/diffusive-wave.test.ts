import assert from 'node:assert/strict';import test from 'node:test';
import {runHydraulicScenario,type HydraulicGrid,type HydraulicScenario} from '../src/hydrology/diffusive-wave.ts';
const grid=(w:number,h:number,bed:number[],dx=10,dy=10):HydraulicGrid=>({width:w,height:h,dx,dy,bedM:Float64Array.from(bed)});
const scenario=(depth:number[],overrides:Partial<HydraulicScenario>={}):HydraulicScenario=>({durationS:600,maxStepS:2,roughness:.04,rainMmPerHour:0,initialDepthM:Float64Array.from(depth),...overrides});
const approx=(a:number,b:number,t=1e-9)=>assert.ok(Math.abs(a-b)<=t,`${a} versus ${b} (tol ${t})`);
test('canonical lake at rest over uneven bed is exactly well-balanced with no rain',()=>{
 const z=[1,2,3,1,4,2],h=z.map(x=>5-x),r=runHydraulicScenario(grid(3,2,z),scenario(h));
 assert.equal(r.complete,true);assert.deepEqual([...r.depthM],h);approx(r.massResidualM3,0);
});
test('manufactured uniform rainfall on flat sealed rectangular mesh has exact analytical depth and mass',()=>{
 const g=grid(3,2,[0,0,0,0,0,0],10,25),r=runHydraulicScenario(g,scenario([0,0,0,0,0,0],{durationS:3600,maxStepS:60,rainMmPerHour:100}));
 assert.equal(r.complete,true);for(const h of r.depthM)approx(h,.1);approx(r.rainVolumeM3,150);approx(r.finalVolumeM3,150);approx(r.massResidualM3,0);
});
test('dry sill and unknown cells are closed; downhill wetting stays nonnegative and conservative',()=>{
 const g=grid(4,1,[0,2,NaN,0]),r=runHydraulicScenario(g,scenario([1,0,NaN,0]));assert.equal(r.complete,true);assert.deepEqual([...r.depthM],[1,0,NaN,0]);assert.equal(r.unknownCells,1);
 const s=runHydraulicScenario(grid(3,1,[2,1,0]),scenario([1,0,0],{durationS:30,maxStepS:10}));assert.equal(s.complete,true);assert.ok(s.depthM[2]>0);assert.ok(s.depthM.every(x=>x>=0));approx(s.massResidualM3,0,1e-8);
});
// Two-cell flat bed semi-discrete DWE has exact scalar separated-variable relation.
// h0+h1=2, h0=1+x, h1=1-x; positive x. dx=dy=10, n=.04. Before regularization,
// x' = -((1+x)^(5/3)/(.04*10))*sqrt(2*x/10). Integrate 1/|x'| from x to x0.
function referenceTime(x:number){const lo=x,hi=.5,N=20000,d=(hi-lo)/N;const f=(u:number)=>.4/(Math.pow(1+u,5/3)*Math.sqrt(2*u/10));let sum=f(lo)+f(hi);for(let i=1;i<N;i++)sum+=(i%2?4:2)*f(lo+i*d);return sum*d/3;}
test('manufactured two-cell redistribution converges to independently integrated scalar ODE',()=>{
 const g=grid(2,1,[0,0]),durationS=referenceTime(.2),coarse=runHydraulicScenario(g,scenario([1.5,.5],{durationS,maxStepS:.05})),fine=runHydraulicScenario(g,scenario([1.5,.5],{durationS,maxStepS:.005}));
 assert.ok(coarse.complete&&fine.complete);const ec=Math.abs(coarse.depthM[0]-1.2),ef=Math.abs(fine.depthM[0]-1.2);assert.ok(ef<ec/3,`${ec}, ${ef}`);assert.ok(ef<.002);approx(fine.depthM[0]+fine.depthM[1],2);
});
test('step budget exposes partial result and refuses invalid inputs',()=>{
 const g=grid(2,1,[0,0]),r=runHydraulicScenario(g,scenario([1,0],{maxSteps:1,maxStepS:.01}));assert.equal(r.complete,false);assert.equal(r.steps,1);assert.ok(r.elapsedS<600);approx(r.massResidualM3,0);
 assert.throws(()=>runHydraulicScenario(g,scenario([1,-1])));assert.throws(()=>runHydraulicScenario(grid(1,1,[NaN]),scenario([0])));assert.throws(()=>runHydraulicScenario(g,scenario([0,0],{roughness:0})));
});
import {cropHydraulicGrid} from '../src/hydrology/hydraulic-crop.ts';
test('native crop preserves sample identity, dry beds, and unknown barriers at tile edges',()=>{
 const source=Float64Array.from([1,2,3,4,5,6,7,8,NaN]);const c=cropHydraulicGrid(source,3,3,10,10,2,2,2);
 assert.deepEqual([c.x0,c.y0],[1,1]);assert.deepEqual([...c.grid.bedM],[5,6,8,NaN]);assert.deepEqual([...c.initialDepthM],[0,0,0,NaN]);
});

test('rectangular-grid transpose symmetry, steep dry cells and unknown-rain accounting',()=>{
 // Transposing swaps face width and normal spacing; outcome must transpose too.
 const bed=[5,0,NaN,3,0,1],h=[.3,0,NaN,.1,.2,0];
 const transpose=(a:number[]|Float64Array,w:number,h:number)=>Array.from({length:w*h},(_,i)=>a[(i%h)*w+Math.floor(i/h)]);
 const options={durationS:90,maxStepS:15,rainMmPerHour:80,roughness:.025};
 const a=runHydraulicScenario(grid(3,2,bed,5,20),scenario(h,options));
 const b=runHydraulicScenario(grid(2,3,transpose(bed,3,2),20,5),scenario(transpose(h,3,2),options));
 assert.ok(a.complete&&b.complete);assert.equal(a.unknownCells,1);assert.equal(b.unknownCells,1);
 for(const [i,x] of transpose(a.depthM,3,2).entries())if(Number.isNaN(x))assert.ok(Number.isNaN(b.depthM[i]));else{assert.ok(x>=0&&b.depthM[i]>=0);approx(x,b.depthM[i],1e-9);}
 const expectedRain=80/3.6e6*90*5*100;approx(a.rainVolumeM3,expectedRain);approx(a.massResidualM3,0,1e-8);approx(b.massResidualM3,0,1e-8);
});
