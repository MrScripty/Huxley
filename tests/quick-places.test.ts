import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {quickPlaceEntries} from '../src/quick-places.ts';
const d=JSON.parse(readFileSync(new URL('../public/data/administrative-boundaries.geojson',import.meta.url),'utf8'));
function ringContains(ring:number[][],lng:number,lat:number){
 let inside=false;
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const a=ring[i],b=ring[j];
  if((a[1]>lat)!==(b[1]>lat)&&lng<(b[0]-a[0])*(lat-a[1])/(b[1]-a[1])+a[0])inside=!inside;
 }
 return inside;
}
test('settlement-level targets remain within corresponding simplified areas',()=>{
 for(const p of quickPlaceEntries.filter(p=>p.id!=='island')){
  const f=d.features.find(f=>f.properties.id===p.id);
  assert.ok(f&&p.source?.startsWith('https:'));
  const polys=f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates;
  assert.ok(polys.some(poly=>ringContains(poly[0],p.lng,p.lat)&&!poly.slice(1).some(r=>ringContains(r,p.lng,p.lat))),p.name);
 }
});
