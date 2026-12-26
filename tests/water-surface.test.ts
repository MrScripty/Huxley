import assert from 'node:assert/strict';
import test from 'node:test';
import {rippleNormal,rippleShade,waterFrame,waterPatternTransform,collectWaterShapes,paintWaterMask} from '../src/water-surface.ts';
import type {Geometry} from 'geojson';
const center=[118.732,9.735] as const;
const poly:Geometry={type:'Polygon',coordinates:[[[118.730,9.733],[118.734,9.733],[118.734,9.737],[118.730,9.737],[118.730,9.733]],[[118.731,9.734],[118.731,9.736],[118.732,9.736],[118.731,9.734]]]};
test('periodic local normal field is unit length, reacts to solar direction and has no night claim',()=>{
 for(const [x,y] of [[0,0],[13,14],[-5,25],[999,1005]]){const n=rippleNormal(x,y),p=rippleNormal(x+96,y-96);assert.ok(Math.abs(Math.hypot(...n)-1)<1e-12);assert.ok(n.every((v,i)=>Math.abs(v-p[i])<1e-12));}
 let opposite=0;for(let x=0;x<100;x++)if(rippleShade(x,10,{elevation:30,azimuth:90}).light!==rippleShade(x,10,{elevation:30,azimuth:270}).light)opposite++;
 assert.ok(opposite>50);assert.equal(rippleShade(1,2,{elevation:-5,azimuth:180}).alpha,0);assert.equal(rippleShade(1,2,{elevation:5,azimuth:180}).alpha,0);
});
test('only real supported mapped polygon classes including holes are used',()=>{
 const f=waterFrame(...center)!;
 const features=[{properties:{class:'ocean'},geometry:poly},{properties:{class:'lake',intermittent:true},geometry:poly},{properties:{class:'swimming_pool'},geometry:poly},{properties:{class:'river'},geometry:poly},{properties:{class:'ocean'},geometry:{type:'LineString',coordinates:[[118.732,9.735],[118.733,9.736]]} as Geometry}];
 const r=collectWaterShapes(features,f);assert.equal(r.length,1);assert.equal(r[0].rings.length,2);assert.equal(r[0].vertices,9);
 const fill:string[]=[],fake={clearRect:()=>{},beginPath:()=>{},moveTo:()=>{},lineTo:()=>{},closePath:()=>{},fill:(rule:string)=>fill.push(rule),fillStyle:''};
 paintWaterMask(fake as unknown as CanvasRenderingContext2D,768,f,r);assert.deepEqual(fill,['evenodd']);
});
test('bounded coverage, stable world phase, local square coordinates',()=>{
 const f=waterFrame(...center)!,near=waterFrame(center[0]+.00001,center[1])!;assert.equal(f.key,near.key);assert.deepEqual(waterPatternTransform(f,768),waterPatternTransform(near,768));assert.equal(waterFrame(0,90),null);
 const next=waterFrame(center[0]+.002,center[1])!,point=[f.center[0],f.center[1]],phase=(v:typeof f)=>{const t=waterPatternTransform(v,768),px=768/(2*v.radius),x=384+(point[0]-v.center[0])*px,y=384-(point[1]-v.center[1])*px;const mod=(x:number)=>((x%128)+128)%128;return [mod((x-t.x)/t.scale),mod((y-t.y)/t.scale)];};
 assert.ok(phase(f).every((v,i)=>Math.abs(v-phase(next)[i])<1e-6));
 assert.equal(collectWaterShapes(Array(800).fill({properties:{class:'ocean'},geometry:poly}),f).length,512);
});
