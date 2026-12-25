import assert from 'node:assert/strict';
import test from 'node:test';
import {initialMapHealth,recoverMap} from '../src/map-recovery.ts';
test('initial failure/timeout preserves source panel but marks map unusable; late style load recovers',()=>{
 const failed=recoverMap(initialMapHealth,'resource-error');
 assert.equal(failed.phase,'unavailable');assert.equal(failed.usable,false);assert.equal(failed.retry,true);
 assert.equal(recoverMap(initialMapHealth,'timeout').usable,false);
 const ready=recoverMap(failed,'ready');assert.equal(ready.phase,'ready');assert.equal(ready.retry,false);assert.equal(ready.usable,true);
});
test('late tile errors and graphics loss are distinct',()=>{
 const ready=recoverMap(initialMapHealth,'ready');
 const partial=recoverMap(ready,'resource-error');assert.equal(partial.phase,'partial');assert.equal(partial.usable,true);
 const lost=recoverMap(ready,'context-lost');assert.equal(lost.usable,false);assert.equal(lost.retry,true);
 const restored=recoverMap(lost,'context-restored');assert.equal(restored.usable,true);
});
