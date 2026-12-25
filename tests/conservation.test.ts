import assert from 'node:assert/strict';
import test from 'node:test';
import {discoverParkSource,conservationClass,conservationLayers} from '../src/conservation/areas.ts';
test('only explicit conservation classes are admitted',()=>{
 assert.equal(conservationClass('national_park'),'Mapped national park');
 assert.equal(conservationClass('marine_protected_area'),'Mapped marine protected area');
 assert.equal(conservationClass('park'),null);
 assert.equal(conservationClass('toString'),null);
 assert.equal(conservationClass(undefined),null);
});
test('source discovery requires an exposed park vector source',()=>{
 const source={type:'vector' as const,tiles:['https://example.invalid/{z}/{x}/{y}']};
 assert.equal(discoverParkSource({sources:{base:source},layers:[{id:'labels',type:'symbol',source:'base','source-layer':'park'}]}),'base');
 assert.equal(discoverParkSource({sources:{base:source},layers:[]}),null);
});
test('overlay uses explicitly bounded regional zooms and filters to area polygons',()=>{
 const layers=conservationLayers('base');
 assert.deepEqual(layers.map(l=>[l.type,l.minzoom,l.maxzoom]),[['fill',7,16],['line',7,16]]);
 assert.ok(JSON.stringify(layers[0]).includes('Polygon'));
 assert.ok(JSON.stringify(layers[0]).includes('national_park'));
});
