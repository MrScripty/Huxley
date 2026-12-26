import assert from 'node:assert/strict'
import test from 'node:test'
import {utilityComparison,utilityReferenceDate,utilityLabels,utilitySources,householdServices,selectedInternetRates} from '../src/utility-statistics.ts'
test('historical date, distinct administrative scope and denominators',()=>{assert.equal(utilityReferenceDate,'2020-05-01');assert.match(householdServices[0].name,/excludes Puerto Princesa/);assert.equal(householdServices[0].households,230809);assert.equal(householdServices[1].households,82100)})
test('published values use correct data source, metrics and bounds',()=>{for(const metric of Object.keys(utilityLabels) as (keyof typeof utilityLabels)[])assert.ok(utilityComparison(metric).every(row=>row.percent>=0&&row.percent<=100));assert.equal(utilityComparison('internet')[0].percent,37.7);assert.equal(utilityComparison('internet')[1].source,utilitySources.internet);assert.equal(utilityComparison('electricLighting')[0].percent,55.4);assert.equal(utilityComparison('ownDrinkingFaucet')[1].percent,24.1);assert.equal(utilityComparison('electricLighting')[1].source,utilitySources.city)})
test('selected municipality percentages are separate, not additive or a coverage map',()=>{assert.equal(selectedInternetRates.length,6);assert.equal(selectedInternetRates.find(a=>a.name==='Balabac')?.percent,15.7);assert.ok(selectedInternetRates.every(a=>a.percent>0&&a.percent<=100))})

import {dictConnectivityReports,connectivityRows,paleCoReliabilityReference} from '../src/utility-statistics.ts'
test('DICT dated government reports retain distinct metrics and no fabricated unknowns',()=>{
 const [july,feb]=dictConnectivityReports;
 assert.equal(july.date,'2026-07-17');assert.equal(feb.date,'2026-02-27');
 assert.deepEqual(connectivityRows(july).map(r=>r.count),[639,207]);
 assert.deepEqual(connectivityRows(feb).map(r=>r.count),[345,115]);
 assert.equal(feb.operationalSites,null);assert.equal(july.existingSites,null);assert.equal(july.downSites,null);
 assert.ok(dictConnectivityReports.every(r=>r.scope.includes('Palawan')&&r.url.startsWith('https://pia.gov.ph/news/')));
 assert.match(paleCoReliabilityReference,/^https:\/\/paleco\.net\/.+#page=14$/);
});

import {barangaySignalPresence,barangaySignalSource,signalScopeNote} from '../src/utility-statistics.ts'
test('PSA 2020 barangay signal-presence denominator and distinct province/city scope',()=>{
 const [province,city]=barangaySignalPresence;
 assert.equal(barangaySignalSource.referenceDate,'2020-05-01');assert.equal(barangaySignalSource.publication,'2022-06');
 assert.deepEqual([province.barangays,province.cellular,province.landline],[367,364,1]);
 assert.deepEqual([city.barangays,city.cellular,city.landline],[66,66,28]);
 for(const r of barangaySignalPresence){assert.equal(Number((100*r.cellular/r.barangays).toFixed(2)),r.cellularPercent);assert.equal(Number((100*r.landline/r.barangays).toFixed(2)),r.landlinePercent)}
 assert.match(signalScopeNote,/not people or land area/);assert.match(signalScopeNote,/uptime or current service/);
 assert.match(province.area,/excludes Puerto Princesa/);
});
