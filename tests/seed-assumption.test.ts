import assert from 'node:assert/strict';import test from 'node:test';
import {assumptionMatches,seedAssumption} from '../src/hazards/seed-assumption.ts';
test('a source interpretation is bound to the exact tile, cell and scenario level',()=>{
 const t={x:3400,y:1933,z:12},seed={row:15,col:63};
 const a=seedAssumption(t,seed,5);
 assert.equal(assumptionMatches(a,seedAssumption(t,seed,5)),true);
 assert.equal(assumptionMatches(undefined,seedAssumption(t,seed,5)),false);
 assert.equal(assumptionMatches(a,seedAssumption(t,seed,10)),false);
 assert.equal(assumptionMatches(a,seedAssumption(t,{row:16,col:63},5)),false);
 assert.equal(assumptionMatches(a,seedAssumption({...t,x:3401},seed,5)),false);
});
test('invalid scenario numeric input cannot establish seed interpretation',()=>{
 assert.throws(()=>seedAssumption({x:3400,y:1933,z:12},{row:256,col:1},5));
 assert.throws(()=>seedAssumption({x:3400,y:1933,z:12},{row:1,col:1},100));
});
