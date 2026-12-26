import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {landDensity, landDensitySource, recentPalay, recentPalayRows} from '../src/land-resource-snapshot.ts';
test('published land area and density require exact census identity, date and count',()=>{
 const source=JSON.parse(fs.readFileSync('public/data/socioeconomic.json','utf8'));
 assert.equal(source.population.areas.length,25);
 for(const area of source.population.areas) assert.ok(landDensity(area.id,area.value,source.population.asOf),area.id);
 assert.deepEqual(landDensity('palawan-province',968795,'2024-07-01'),{areaKm2:13511.74,peoplePerKm2:72});
 assert.deepEqual(landDensity('puerto-princesa',316384,'2024-07-01'),{areaKm2:2048.27,peoplePerKm2:154});
 assert.deepEqual(landDensity('cuyo',24702,'2024-07-01'),{areaKm2:27.46,peoplePerKm2:900});
 assert.equal(landDensity('cuyo',24702,'2024-07-02'),null);
 assert.equal(landDensity('cuyo',0,'2024-07-01'),null);
 assert.equal(landDensity('unknown',24702,'2024-07-01'),null);
 assert.equal(landDensitySource.release,'2026-08-05');
});
test('scope-safe quarterly crop evidence does not substitute combined or municipality figures',()=>{
 assert.equal(recentPalayRows.length,3);
 const province=recentPalay('palawan-province')!,city=recentPalay('puerto-princesa')!,combined=recentPalay('palawan-plus-ppc')!;
 assert.equal(province.productionTons+city.productionTons,combined.productionTons);
 assert.equal(combined.previousTons,86026);
 assert.equal(combined.harvestedHa,10843);
 assert.equal(combined.previousHa,21179);
 assert.equal(province.harvestedHa,null);
 assert.equal(city.previousTons,null);
 assert.equal(recentPalay('aborlan'),null);
});
