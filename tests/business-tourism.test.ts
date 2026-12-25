import assert from 'node:assert/strict'
import test from 'node:test'
import {arrivalSummary,foreignArrivals,businessSources,establishments} from '../src/business-tourism.ts'
test('annual foreign totals and 2023 grand count match reported official totals',()=>{assert.equal(arrivalSummary(2023).foreign,571783);assert.equal(arrivalSummary(2023).total,1516993);assert.equal(arrivalSummary(2022).foreign,154358);assert.equal(arrivalSummary(2021).foreign,10867)})
test('foreign visitor groups preserve others and zero values',()=>{const rows=foreignArrivals(2023);assert.equal(rows.length,19);assert.equal(rows[0].nationality,'Others');assert.equal(rows.find(r=>r.nationality==='Canada')?.count,14757);assert.equal(foreignArrivals(2021).find(r=>r.nationality==='UK')?.count,0)})
test('tourism scope not claimed as city coverage and establishment measures separately scoped',()=>{assert.match(businessSources.tourism.scope,/does not specify/);assert.match(establishments[1].area,/excludes/);assert.equal(establishments[1].establishments,2832);assert.equal(establishments[2].employment,18508)})
