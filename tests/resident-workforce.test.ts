import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {workforceRows,describeResidentWorkforce,workforceReference,workforceLimitation,workforceSources} from '../src/resident-workforce.ts';
test('every official census area including independent city has one workforce row',()=>{
 const d=JSON.parse(readFileSync(new URL('../public/data/socioeconomic.json',import.meta.url),'utf8'));
 assert.equal(workforceRows.length,25);assert.deepEqual(workforceRows.map(r=>r[0]).sort(),d.population.areas.map((a:{id:string})=>a.id).sort());
 for(const row of workforceRows){const [,population,gainful,...sectors]=row;assert.ok(population>=gainful&&gainful>0);assert.ok(Math.abs(sectors.reduce<number>((sum,n)=>sum+(n??0),0)-gainful)<=2)}
});
test('published municipal totals and broad sector counts are preserved, no current jobs inference',()=>{
 const coron=describeResidentWorkforce('coron')!;assert.equal(coron.population,42886);assert.equal(coron.gainful,23034);assert.equal(coron.rate?.toFixed(1),'53.7');assert.equal(coron.sectors[2].count,11017);
 assert.equal(describeResidentWorkforce('el-nido')?.sectors[2].count,8764);
 assert.equal(describeResidentWorkforce('kalayaan')?.sectors[3].count,null);
 assert.equal(describeResidentWorkforce('unknown'),null);
 assert.equal(describeResidentWorkforce('puerto-princesa')?.source.released,'2025-04-10');
 assert.equal(describeResidentWorkforce('palawan-province')?.gainful,307718);
 assert.match(workforceReference,/20% household sample/);assert.match(workforceLimitation,/not the labor-force employment or unemployment rate/);assert.match(workforceLimitation,/rounding/);assert.equal(workforceSources.license,'CC BY 4.0');
});
