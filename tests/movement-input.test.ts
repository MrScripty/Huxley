import assert from 'node:assert/strict';
import test from 'node:test';
import {resolveMovement,FrameClock} from '../src/movement-input.ts';
test('opposing controls cancel and diagonals use a single direction without speed boost',()=>{
 assert.deepEqual(resolveMovement(new Set(['w','s','a','d','q','e'])),{turn:0,offsetDegrees:0,moving:false});
 assert.deepEqual(resolveMovement(new Set(['w','d','e'])),{turn:1,offsetDegrees:45,moving:true});
 assert.deepEqual(resolveMovement(new Set(['s','a'])),{turn:0,offsetDegrees:-135,moving:true});
});
test('first frame or reset has no catch-up; stalls bounded and backward timestamps ignored',()=>{
 const c=new FrameClock();
 assert.equal(c.delta(100),0);assert.equal(c.delta(116),.016);assert.equal(c.delta(5000),.06);
 c.reset();assert.equal(c.delta(8000),0);assert.equal(c.delta(7999),0);assert.equal(c.delta(7999),0);
 assert.equal(c.delta(NaN),0);assert.equal(c.delta(9000),0);
});
