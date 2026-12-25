import assert from 'node:assert/strict';
import test from 'node:test';
import {readDemProvenance,demProvenanceLabel,DEM_CREDIT} from '../src/hazards/dem.ts';
test('actual provider receipt source header remains tile-level only',()=>{
 const header='srtm/N10E118.tif, srtm/N09E118.tif, gmted/10N090E_20101117_gmted_mea075.tif, gmted/10S090E_20101117_gmted_mea075.tif';
 const p=readDemProvenance(new Headers({'x-amz-meta-x-imagery-sources':header}));
 assert.equal(p.headerStatus,'provided');assert.equal(p.contributingSources?.length,4);
 assert.equal(p.contributingSources?.[0],'srtm/N10E118.tif');
 assert.match(demProvenanceLabel(p),/per-pixel source\/vertical datum.*not independently established/);
 assert.match(DEM_CREDIT,/U\.S\. Geological Survey/);
});
test('absent, unexposed, blank or legacy contributor headers are handled honestly',()=>{
 for(const headers of [new Headers(),new Headers({'x-amz-meta-x-imagery-sources':' ,  '})]){
  const p=readDemProvenance(headers);assert.equal(p.headerStatus,'unknown');assert.equal(p.contributingSources,null);assert.match(demProvenanceLabel(p),/unavailable/);
 }
 assert.equal(readDemProvenance(new Headers({'x-imagery-sources':'srtm/legacy.tif'})).contributingSources?.[0],'srtm/legacy.tif');
 assert.match(demProvenanceLabel(),/unavailable/);
});
