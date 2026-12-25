import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const data=JSON.parse(readFileSync(new URL('../public/data/administrative-crosswalk.json',import.meta.url),'utf8'));
test('all Palawan municipalities, province and independent HUC have unique official codes',()=>{
  const a=data.administrativeUnits;
  assert.equal(a.length,25);
  for (const f of ['id','psgc10','correspondenceCode9']) assert.equal(new Set(a.map(x=>x[f])).size,a.length);
  assert.ok(a.every(x=>/^\d{10}$/.test(x.psgc10)&&/^\d{9}$/.test(x.correspondenceCode9)));
  assert.equal(a.filter(x=>x.level==='municipality').length,23);
  assert.ok(a.filter(x=>x.level==='municipality').every(x=>x.parentId==='palawan-province'));
  assert.equal(a.find(x=>x.id==='palawan-province').psgc10,'1705300000');
  const p=a.find(x=>x.id==='puerto-princesa');
  assert.equal(p.psgc10,'1731500000');
  assert.equal(p.correspondenceCode9,'175316000');
  assert.equal(p.parentId,undefined);
});
