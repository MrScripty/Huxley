import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import test from 'node:test';
import {nativeForestManifest as m} from '../src/native-forest-data.ts';
import {nativeIndex,nativePackedClass,nativeForestSupport,createNativeForest} from '../src/native-forest.ts';
import {vegetationMasks} from '../src/vegetation-mask-data.ts';
import {maskIndex,packedClass} from '../src/vegetation-mask.ts';
import {buildCanopy} from '../src/world.ts';
const hash=(x:Uint8Array)=>createHash('sha256').update(x).digest('hex'),groups=new Map<string,Uint8Array>();
for(const [id,meta] of Object.entries(m.groups)){const b=readFileSync(new URL('../public/data/forest-native/'+id+'.bin',import.meta.url));assert.equal(b.length,meta[0]);assert.equal(hash(b),meta[1]);groups.set(id,b);}
const coarse=new Map<string,Uint8Array>();for(const t of vegetationMasks)coarse.set(t.id,gunzipSync(Buffer.from(await t.load(),'base64')));
const coarseAt=(p:readonly [number,number])=>{const a=maskIndex(p);return a?packedClass(coarse.get(a.id)!,a.index):null;};
const N=m.tileSide,C=m.cellsPerDegree;
const R=6378137,ORIGIN_X=13024380.422813008,ORIGIN_Y=1288857.1804959085,DEG=Math.PI/180;
const coarseCode=(x:number,y:number)=>{if(x<0||x>=3340||y<0||y>=3954)return 0;const id=Math.floor(y/1977)+'-'+Math.floor(x/1670),offset=(y%1977)*1670+x%1670;return(coarse.get(id)![offset>>>2]>>>((offset&3)*2))&3;};
const xy=(lon:number,lat:number)=>[Math.floor((R*lon*DEG-ORIGIN_X)/100),Math.floor((ORIGIN_Y-R*Math.log(Math.tan(Math.PI/4+lat*DEG/2)))/100)] as const;
const classCounts=(data:Uint8Array)=>{const counts=[0,0,0,0];for(const a of data){counts[a&3]++;counts[(a>>>2)&3]++;counts[(a>>>4)&3]++;counts[(a>>>6)&3]++;}return counts;};
const point=(x:number,y:number,i:number,j:number)=>[117+(x*N+i+.5)/C,12-(y*N+j+.5)/C] as const;
const receipt=JSON.parse(readFileSync(new URL('../docs/native-forest-receipt.json',import.meta.url),'utf8'));
test('all 832 exact native classification tiles have stable byte coverage, groups and counts',()=>{
 const sums=[0,0,0,0],offsets=new Map<string,number>();let mixed=0,uniform=0;assert.equal(m.tiles.length,832);assert.equal(groups.size,66);assert.equal(groups.values().reduce((v,b)=>v+b.length,0),3176040);
 for(const [x,y,v,start,size,sha,count] of m.tiles){assert.equal(nativeIndex(point(x,y,0,0))?.id,x+':'+y);if(typeof v==='number'){sums[v]+=N*N;uniform++;continue;}mixed++;assert.equal(start,offsets.get(v)??0);offsets.set(v,start+size!);const packed=gunzipSync(groups.get(v)!.subarray(start,start+size!));assert.equal(packed.length,N*N/4);assert.equal(hash(packed),sha);const actual=classCounts(packed);assert.deepEqual(actual,count);actual.forEach((n,i)=>sums[i]+=n);}
 assert.deepEqual(sums,[m.totals.nonForest,m.totals.tree,m.totals.mangrove,m.totals.unknown]);assert.equal(mixed,274);assert.equal(uniform,558);assert.ok([...groups.values()].every(b=>b.length<=250000));for(const [key,n] of offsets)assert.equal(n,groups.get(key)!.length);
});
test('six selected actual tile windows exactly reproduce coarse-vs-native known-pixel confusion',()=>{
 for(const [id,expected] of Object.entries(receipt.selectedTileComparisons)){const [x,y]=id.split('-').map(Number);const t=m.tiles.find(t=>t[0]===x&&t[1]===y)!;assert.ok(t.length>3);const p=gunzipSync(groups.get(t[2] as string)!.subarray(t[3]!,t[3]!+t[4]!));const stats=[0,0,0,0,0],columns=Array.from({length:N},(_,i)=>xy(point(x,y,i,0)[0],0)[0]);
  for(let j=0;j<N;j++){const row=xy(117,point(x,y,0,j)[1])[1];for(let i=0;i<N;i++){const k=j*N+i,native=(p[k>>>2]>>>((k&3)*2))&3;if(native===3)continue;const c=coarseCode(columns[i],row),a=c===1||c===2,b=native===1||native===2;stats[a?(b?0:1):(b?2:3)]++;if(a&&b&&c!==native)stats[4]++;}}
  assert.deepEqual(stats,expected,id);
 }
 assert.equal(m.totals.coarseFP,3765848);assert.equal(m.totals.coarseFN,1815970);
});
const wait=(fn:()=>boolean)=>new Promise<void>((resolve,reject)=>{const limit=Date.now()+5000;function poll(){if(fn())resolve();else if(Date.now()>limit)reject(Error('Load did not settle'));else setTimeout(poll,5);}poll();});
const view=(x:number,y:number)=>{const [lon,lat]=point(x,y,600,600);return {west:lon-.002,east:lon+.002,south:lat-.002,north:lat+.002};};
test('native loader keeps current decoded bounds, groups reused, unknown not converted to positive fallback',async()=>{
 const calls:string[]=[];const n=createNativeForest(()=>{},async k=>{calls.push(k);return groups.get(k)!;});const x=23,y=8,p=point(x,y,600,600);n.refresh(view(x,y));assert.equal(n.query(p),null);await wait(()=>!n.coverage().pending);assert.equal(n.coverage().ready,1);assert.equal(n.coverage().decodedBytes,360000);assert.equal(calls.length,1);const a=n.query(p);assert.notEqual(a,null);n.refresh(view(x,y));assert.equal(calls.length,1);n.refresh(view(1,5));assert.equal(n.query(p),null);assert.equal(n.coverage().decodedBytes,0);assert.equal(n.query(point(1,5,600,600)),'nodata');assert.equal(nativeForestSupport('nodata',()=> 'woodland'),null);assert.equal(nativeForestSupport('nonforest',()=> 'woodland'),null);assert.equal(nativeForestSupport(null,()=> 'woodland'),'woodland');n.refresh(view(x,y));await wait(()=>!n.coverage().pending);assert.equal(calls.length,1);assert.equal(n.query(p),a);n.refresh(null);assert.equal(n.coverage().ready,0);assert.equal(n.coverage().decodedBytes,0);n.dispose();
});
test('native SHA failure and stale completion cannot admit unsupported data',async()=>{
 let finish:((b:Uint8Array)=>void)|undefined;const n=createNativeForest(()=>{},()=>new Promise(resolve=>finish=resolve));n.refresh(view(23,8));await wait(()=>!!finish);n.refresh(view(1,5));finish!(groups.get('5-1')??new Uint8Array(10));await new Promise(r=>setTimeout(r,20));assert.equal(n.query(point(23,8,600,600)),null);assert.equal(n.coverage().decodedBytes,0);n.dispose();
 const bad=createNativeForest(()=>{},async()=>new Uint8Array(100));bad.refresh(view(23,8));await wait(()=>!bad.coverage().pending);assert.equal(bad.coverage().failed,1);assert.equal(bad.query(point(23,8,600,600)),null);bad.dispose();
});
test('actual source candidate sample obeys native nonforest masks while OSM precedence and obstacles remain',async()=>{
 const n=createNativeForest(()=>{},async k=>groups.get(k)!);const b={west:119.388,south:11.1765,east:119.395,north:11.1835};n.refresh(b);await wait(()=>!n.coverage().pending);assert.ok(n.coverage().ready>0);const before=buildCanopy(b,[],[],17,undefined,coarseAt),after=buildCanopy(b,[],[],17,undefined,p=>nativeForestSupport(n.query(p),()=>coarseAt(p)));assert.ok(before.features.length>0&&after.features.length>0);let wrongBefore=0;const center=(f:typeof before.features[number])=>{const r=f.geometry.coordinates[0].slice(0,-1);return r.reduce((a,p)=>[a[0]+p[0]/r.length,a[1]+p[1]/r.length],[0,0]) as [number,number];};for(const f of before.features){const cl=n.query(center(f));if(cl!==f.properties.class)wrongBefore++;}for(const f of after.features)assert.equal(n.query(center(f)),f.properties.class);assert.ok(wrongBefore>0,wrongBefore);console.log('native actual-source canopy candidates',JSON.stringify({coarse:before.features.length,coarseDisagreements:wrongBefore,native:after.features.length,nativeDisagreements:0}));
 const polygon={geometry:{type:'Polygon' as const,coordinates:[[[b.west,b.south],[b.east,b.south],[b.east,b.north],[b.west,b.north],[b.west,b.south]]]},properties:{class:'wood'}};const osm=buildCanopy(b,[polygon],[],17,undefined,p=>nativeForestSupport(n.query(p),()=>coarseAt(p)));assert.ok(osm.features.every(f=>f.properties.support==='osm'));assert.equal(buildCanopy(b,[polygon],[polygon],17,undefined,p=>nativeForestSupport(n.query(p),()=>coarseAt(p))).features.length,0);n.dispose();
});
