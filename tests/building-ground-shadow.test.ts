import assert from 'node:assert/strict';
import test from 'node:test';
import {collectGroundShadows,groundFrame,groundOffset,paintGroundShadows} from '../src/building-ground-shadow.ts';
import type {Geometry} from 'geojson';
const props={render_height:12,render_min_height:0};
const polygon:Geometry={type:'Polygon',coordinates:[[[118.7383,9.7391],[118.73845,9.7391],[118.73845,9.7393],[118.7383,9.7393],[118.7383,9.7391]]]};
const point={lng:118.7384,lat:9.7392};
test('flat projection uses opposite solar azimuth and height/tan elevation',()=>{
 const east=groundOffset(12,{elevation:45,azimuth:90})!;assert.ok(Math.abs(east[0]+12)<1e-8&&Math.abs(east[1])<1e-8);
 const north=groundOffset(12,{elevation:30,azimuth:0})!;assert.ok(Math.abs(north[1]+12*Math.sqrt(3))<1e-8);
 assert.equal(groundOffset(12,{elevation:11,azimuth:0}),null);assert.equal(groundOffset(30,{elevation:12,azimuth:0}),null);assert.equal(groundOffset(-1,{elevation:45,azimuth:0}),null);
});
test('Mercator frame snaps to stable local cells and has aligned corners',()=>{
 const frame=groundFrame(point)!;assert.ok(frame.radius>450&&frame.radius<460);
 assert.equal(groundFrame({lng:point.lng+.00001,lat:point.lat})!.key,frame.key);assert.notEqual(groundFrame({lng:point.lng+.002,lat:point.lat})!.key,frame.key);
 assert.equal(frame.coordinates[0][0],frame.coordinates[3][0]);assert.equal(frame.coordinates[0][1],frame.coordinates[1][1]);assert.ok(frame.coordinates[0][1]>frame.coordinates[3][1]);assert.equal(groundFrame({lng:0,lat:90}),null);
});
test('actual provider height eligibility, holes, grouped polygons and distant objects',()=>{
 const f=groundFrame(point)!,sun={elevation:45,azimuth:0};
 const grouped:Geometry={type:'MultiPolygon',coordinates:[(polygon as any).coordinates,(polygon as any).coordinates.map((ring:number[][])=>ring.map(([x,y])=>[x+.00035,y]))]};
 const output=collectGroundShadows([{geometry:grouped,properties:{...props,render_min_height:4}},{geometry:polygon,properties:{...props,hide_3d:true}},{geometry:polygon,properties:{...props,render_height:-3}},{geometry:polygon,properties:{...props,render_height:500}},{geometry:{type:'Polygon',coordinates:[[[118.8,9.8],[118.81,9.8],[118.81,9.81],[118.8,9.8]]]},properties:props}],f,sun);
 assert.equal(output.length,2);for(const shape of output){assert.ok(shape.offsetTop[1]<shape.offsetBase[1]);assert.equal(shape.rings.length,1);assert.equal(shape.vertices,5);}
});
test('one opaque union mask and finite polygon/vertex count',()=>{
 const frame=groundFrame(point)!;const shapes=collectGroundShadows(Array(2000).fill({geometry:polygon,properties:props}),frame,{elevation:45,azimuth:90});assert.equal(shapes.length,1600);
 const fills:string[]=[];const changes:string[]=[];const fake={clearRect:()=>{},beginPath:()=>{},moveTo:()=>{},lineTo:()=>{},closePath:()=>{},fill:(rule?:string)=>fills.push(rule??'default'),createRadialGradient:()=>({addColorStop:()=>{}}),fillRect:()=>{},set globalCompositeOperation(v:string){changes.push(v);},fillStyle:''};
 paintGroundShadows(fake as unknown as CanvasRenderingContext2D,512,frame,shapes.slice(0,1));assert.equal(fills[0],'evenodd');assert.equal(fills.length,5);assert.deepEqual(changes,['destination-in','source-over']);
});
