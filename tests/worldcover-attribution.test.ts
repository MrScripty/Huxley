import test from 'node:test';
import assert from 'node:assert/strict';
import {worldCoverInfo,appendWorldCoverCredit} from '../src/worldcover.ts';
test('published-map attribution includes required year, dataset DOI and correct license',()=>{
 assert.equal(worldCoverInfo.attribution,'© ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium');
 assert.equal(worldCoverInfo.source,'https://doi.org/10.5281/zenodo.7254221');assert.equal(worldCoverInfo.licenseUrl,'https://creativecommons.org/licenses/by/4.0/');
});
