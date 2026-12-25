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

const geometry=JSON.parse(readFileSync(new URL('../public/data/administrative-boundaries.geojson',import.meta.url),'utf8'));
test('open geometry covers 22 municipalities plus HUC with verified PSGC joins',()=>{
  const a=data.administrativeUnits;
  const keys=new Map(a.map(x=>[x.id,x.psgc10]));
  const features=geometry.features;
  assert.equal(features.length,23);
  assert.equal(new Set(features.map(f=>f.properties.id)).size,23);
  assert.deepEqual(a.filter(x=>!features.some(f=>f.properties.id===x.id)).map(x=>x.id).sort(),['kalayaan','palawan-province']);
  assert.equal(geometry.source.license,'CC BY 3.0 IGO');
  for(const f of features){
    assert.equal(f.properties.psgc10,keys.get(f.properties.id));
    assert.equal(f.properties.sourceUpdated,'2026-12-18');
    const polygon=f.geometry;
    assert.ok(['Polygon','MultiPolygon'].includes(polygon.type));
    const components=polygon.type==='Polygon'?[polygon.coordinates]:polygon.coordinates;
    assert.ok(components.length>0);
    for(const component of components){
      assert.ok(component.length>0);
      for(const ring of component){
        assert.ok(ring.length>=4);
        assert.deepEqual(ring[0],ring.at(-1));
        assert.ok(ring.every(c=>c.length===2&&Number.isFinite(c[0])&&Number.isFinite(c[1])&&c[0]>=110&&c[0]<=125&&c[1]>=5&&c[1]<=14));
      }
    }
  }
});
