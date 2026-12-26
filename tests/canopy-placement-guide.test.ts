import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import test from 'node:test';
import maplibregl from 'maplibre-gl';
import {canopyGuide} from '../src/el-nido-canopy-guide-data.ts';
import {canopyPlacementGuide} from '../src/el-nido-canopy-placement-data.ts';
import {modeledCanopyHeight} from '../src/canopy-height-guide.ts';
import {modeledCrownProxy} from '../src/canopy-placement-guide.ts';
import {createHistoricalForest} from '../src/vegetation-mask.ts';
import {crownClearance} from '../src/canopy-obstacles.ts';
import {buildCanopy,canopyInstances,type TreeCollection,type WorldArea} from '../src/world.ts';
const R=6378137,DEG=Math.PI/180;
const W=1024,H=1024,[OX,OY]=canopyGuide.origin,S=canopyGuide.spacing;
const project=(p:readonly number[])=>[R*p[0]*DEG,R*Math.asinh(Math.tan(p[1]*DEG))] as const;
const unproject=(p:readonly number[])=>[p[0]/R/DEG,Math.atan(Math.sinh(p[1]/R))/DEG];
const [west,south,east,north]=canopyGuide.bounds,whole={west,south,east,north},close={west:119.389,east:119.394,south:11.1835,north:11.1885};
const location=[119.3915,11.186] as const;
const fixture=JSON.parse(readFileSync(new URL('./fixtures/el-nido-native-canopy-mask.json',import.meta.url),'utf8'));
const raw=gunzipSync(Buffer.from(fixture.gzipBase64,'base64'));const mask=(j:number)=>!!(raw[j>>3]&(1<<(j&7)));
function stats(data:TreeCollection,view:typeof whole,capped=false){
 const units=new Uint16Array(W*H),[x0,y0]=project([view.west,view.south]),[x1,y1]=project([view.east,view.north]);
 let features=data.features;
 if(capped){const center=maplibregl.MercatorCoordinate.fromLngLat([...location],0); // same renderer output identities by nearest resolved center
  const trees=canopyInstances(data,center,()=>0,590);
  features=trees.map(t=>{const coord=new maplibregl.MercatorCoordinate(t.x+center.x,t.y+center.y,0).toLngLat(),p=project([coord.lng,coord.lat]),r=t.radius/Math.cos(coord.lat*DEG);const ring=Array.from({length:8},(_,i)=>unproject([p[0]+r*Math.cos(i*Math.PI/4),p[1]+r*Math.sin(i*Math.PI/4)]));ring.push(ring[0]);return {type:'Feature',geometry:{type:'Polygon',coordinates:[ring]},properties:{} as TreeCollection['features'][number]['properties']};});
 }
 for(const f of features){const ring=f.geometry.coordinates[0].slice(0,-1),c=ring.reduce((p,q)=>[p[0]+q[0]/ring.length,p[1]+q[1]/ring.length],[0,0]),[cx,cy]=project(c);const radius=Math.hypot(project(ring[0])[0]-cx,project(ring[0])[1]-cy),x=(cx-OX)/S-.5,y=(OY-cy)/S-.5,d=radius/S;
  for(let j=Math.max(0,Math.floor(y-d));j<Math.min(H,Math.ceil(y+d)+1);j++)for(let i=Math.max(0,Math.floor(x-d));i<Math.min(W,Math.ceil(x+d)+1);i++)if((i-x)**2+(j-y)**2<=d*d)units[j*W+i]++;
 }
 let truth=0,predicted=0,intersection=0,overlap=0;
 for(let j=0;j<H;j++){const y=OY-(j+.5)*S;if(y<=y0||y>y1)continue;for(let i=0;i<W;i++){const x=OX+(i+.5)*S;if(x<x0||x>=x1)continue;const k=j*W+i,t=mask(k),p=units[k]>0;if(t)truth++;if(p)predicted++;if(t&&p)intersection++;if(units[k]>1)overlap++;}}
 return {truth,predicted,intersection,overlap,iou:intersection/(truth+predicted-intersection),precision:intersection/predicted,recall:intersection/truth,count:features.length};
}
async function actualForest(){let resolve=()=>{};const changed=new Promise<void>(r=>resolve=r),forest=createHistoricalForest(resolve);forest.refresh(whole);await changed;assert.equal(forest.coverage().ready,1);return forest;}
test('pinned model-native mask/placement receipt, deterministic original cell disk bounds',()=>{
 assert.equal(raw.length,W*H/8);assert.equal(createHash('sha256').update(raw).digest('hex'),fixture.nativeMaskSHA256);
 const buf=Buffer.from(canopyPlacementGuide.dataBase64,'base64');assert.equal(createHash('sha256').update(buf).digest('hex'),canopyPlacementGuide.guideSHA256);
 assert.equal(fixture.nativeCount,294494);let count=0;for(let y=0;y<canopyPlacementGuide.height;y++)for(let x=0;x<canopyPlacementGuide.width;x++){
  const gx=x+canopyPlacementGuide.startX,gy=y+canopyPlacementGuide.startY,p=modeledCrownProxy(gx,gy);if(!p)continue;count++;assert.deepEqual(modeledCrownProxy(gx,gy),p);assert.ok(p.radius<=4.4&&p.radius>=1.5);assert.ok(p.center[0]-gx*9>=p.radius&&p.center[0]+p.radius<=(gx+1)*9&&p.center[1]-gy*9>=p.radius&&p.center[1]+p.radius<=(gy+1)*9);
 }
 assert.equal(count,canopyPlacementGuide.supportedCells);assert.equal(modeledCrownProxy(0,0),null);assert.equal(modeledCrownProxy(NaN,4),null);
});
test('actual canopy disk coverage improves at equal caps against pinned native model, not ground truth',async()=>{
 const forest=await actualForest(),history=(p:readonly [number,number])=>forest.query(p);
 for(const view of [whole,close]){
  const a=buildCanopy(view,[],[],17,undefined,history,modeledCanopyHeight),b=buildCanopy(view,[],[],17,undefined,history,modeledCanopyHeight,modeledCrownProxy);
  assert.equal(a.features.length,b.features.length);assert.deepEqual(a.features.map(f=>f.id),b.features.map(f=>f.id));assert.ok(b.features.some(f=>f.properties.placementSource));
  const prior=stats(a,view),after=stats(b,view);assert.ok(after.iou>prior.iou*1.25);assert.ok(after.precision>prior.precision);assert.ok(after.recall>prior.recall);assert.ok(after.overlap<=prior.overlap);
  const cappedPrior=stats(a,view,true),cappedAfter=stats(b,view,true);assert.equal(cappedPrior.count,cappedAfter.count);assert.ok(cappedAfter.count<=590);assert.ok(cappedAfter.iou>cappedPrior.iou*1.2);
  console.log('CHMv2 proxy evidence',JSON.stringify({view,prior,after,cappedPrior,cappedAfter}));
  const byId=new Map(a.features.map(f=>[f.id,f]));for(const f of b.features){const old=byId.get(f.id)!;assert.equal(f.properties.support,old.properties.support);if(!f.properties.placementSource)assert.deepEqual(f.geometry,old.geometry);}
 }
});
test('reject original shifted proxy if clearance or support changes; no new trees or unknown-as-absence',async()=>{
 const forest=await actualForest(),history=(p:readonly [number,number])=>forest.query(p);const guided=buildCanopy(close,[],[],17,undefined,history,modeledCanopyHeight,modeledCrownProxy),base=buildCanopy(close,[],[],17,undefined,history,modeledCanopyHeight);
 const moved=guided.features.find(f=>f.properties.placementSource)!;const id=String(moved.id),parts=id.split(':').map(Number),proxy=modeledCrownProxy(parts[0],parts[1])!;
 const near=unproject([proxy.center[0]+.8,proxy.center[1]]),line:WorldArea={geometry:{type:'LineString',coordinates:[unproject([proxy.center[0]+.8,proxy.center[1]-10]),unproject([proxy.center[0]+.8,proxy.center[1]+10])]}};
 const rejected=buildCanopy(close,[],[],17,undefined,history,modeledCanopyHeight,modeledCrownProxy,[line]);assert.deepEqual(rejected.features.find(f=>f.id===id),base.features.find(f=>f.id===id));assert.ok(rejected.features.length===base.features.length);
 const poly:WorldArea={geometry:{type:'Polygon',coordinates:[[unproject([proxy.center[0]+.8,proxy.center[1]-2]),unproject([proxy.center[0]+1.8,proxy.center[1]-2]),unproject([proxy.center[0]+1.8,proxy.center[1]+2]),unproject([proxy.center[0]+.8,proxy.center[1]+2]),unproject([proxy.center[0]+.8,proxy.center[1]-2])]]}};
 assert.equal(crownClearance([poly])(proxy.center,proxy.radius*1.25),false);assert.equal(crownClearance([line])(proxy.center,proxy.radius*1.25),false);assert.ok(crownClearance([line])([proxy.center[0]-50,proxy.center[1]],proxy.radius*1.25));
 const noShift=(p:readonly [number,number])=>Math.hypot(p[0]-unproject(proxy.center)[0],p[1]-unproject(proxy.center)[1])<1e-8?null:modeledCanopyHeight(p);
 const fallback=buildCanopy(close,[],[],17,undefined,history,noShift,modeledCrownProxy);assert.deepEqual(fallback.features.find(f=>f.id===id),base.features.find(f=>f.id===id));
 const priorityPolygon:WorldArea={geometry:{type:'Polygon',coordinates:[[[close.west,close.south],[close.east,close.south],[close.east,close.north],[close.west,close.north],[close.west,close.south]]]},properties:{class:'wood'}};
 const osm=buildCanopy(close,[priorityPolygon],[],17,undefined,history,modeledCanopyHeight,modeledCrownProxy);assert.ok(osm.features.every(f=>f.properties.support==='osm'));
 assert.equal(buildCanopy(close,[],[],17,undefined,undefined,modeledCanopyHeight,modeledCrownProxy).features.length,0);
 const small=canopyInstances(guided,maplibregl.MercatorCoordinate.fromLngLat([...location],0),()=>0,300);assert.ok(small.length<=300);
});
