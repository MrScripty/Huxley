import {nativeForestManifest} from './native-forest-data.ts';
import type {ForestKind} from './vegetation-mask.ts';
export type NativeClass='nonforest'|'woodland'|'mangrove'|'nodata';
export type NativeBounds={west:number;south:number;east:number;north:number};
type Group=readonly [number,string];type Uniform=readonly [number,number,number];type Mixed=readonly [number,number,string,number,number,string,readonly number[]];type Tile=Uniform|Mixed;
const manifest=nativeForestManifest as unknown as {tiles:readonly Tile[];groups:Readonly<Record<string,Group>>;bounds:readonly number[]};
const S=1200,C=12000,PACKED=S*S/4,MAX_ACTIVE=9,MAX_GROUPS=8,MAX_LOADING=2;
const lookup=new Map<string,Tile>(manifest.tiles.map(t=>[t[0]+':'+t[1],t]));
const classes=['nonforest','woodland','mangrove','nodata'] as const;
export const nativeForestNotice='ESA WorldCover 2021 historical native 10 m classification (0.3 arcsec), 117.1–119.7°E and 8.3–11.5°N. Native known nonforest and NoData never provide fallback forest support; when native tiles are unavailable or disabled, the original 100 m historical mask is used. Mapped OSM forest still takes precedence. No observed individual trees or current canopy/density claims.';
export function nativeIndex(p:readonly [number,number]):{tile:Tile;id:string;offset:number}|null{
 const [lon,lat]=p;if(!Number.isFinite(lon)||!Number.isFinite(lat)||lon<117.1||lon>=119.7||lat<=8.3||lat>11.5)return null;
 const gx=Math.floor((lon-117)*C+1e-8),gy=Math.floor((12-lat)*C+1e-8),x=Math.floor(gx/S),y=Math.floor(gy/S),id=x+':'+y,tile=lookup.get(id);
 return tile?{tile,id,offset:(gy%S)*S+gx%S}:null;
}
export function nativePackedClass(data:Uint8Array,offset:number):NativeClass|null{
 if(!Number.isSafeInteger(offset)||offset<0||offset>=S*S||data.length!==PACKED)return null;
 return classes[(data[offset>>>2]>>>((offset&3)*2))&3];
}
const sha256=async(b:Uint8Array)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',Uint8Array.from(b))),x=>x.toString(16).padStart(2,'0')).join('');
async function decompress(data:Uint8Array){const buf=await new Response(new Blob([Uint8Array.from(data)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();return new Uint8Array(buf);}
async function defaultGroup(key:string,signal:AbortSignal){const r=await fetch(new URL('data/forest-native/'+key+'.bin',document.baseURI),{signal});if(!r.ok)throw Error('Native forest group HTTP '+r.status);return new Uint8Array(await r.arrayBuffer());}
const desiredTiles=(bounds:NativeBounds|null)=>{
 if(!bounds)return [];
 // Explicit bbox intersection, no overview/acquisition and bounded view residency.
 const x0=Math.max(1,Math.floor((bounds.west-117)*10+1e-9)),x1=Math.min(26,Math.floor((bounds.east-117)*10+1e-9));const y0=Math.max(5,Math.floor((12-bounds.north)*10+1e-9)),y1=Math.min(36,Math.floor((12-bounds.south)*10+1e-9));
 if(![x0,x1,y0,y1].every(Number.isFinite)||x0>x1||y0>y1||(x1-x0+1)*(y1-y0+1)>MAX_ACTIVE)return [];
 const tiles:Tile[]=[];for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++){const t=lookup.get(x+':'+y);if(t)tiles.push(t);}return tiles;
};
/** Compressed-group LRU (≤8) and decoded view-only resident (≤9). At most two
 * concurrent tile loads. Group & uncompressed tile SHA ensures the exact source
 * packed cell payload is used; failed data cannot create new historical support. */
export function createNativeForest(changed:()=>void,loadGroup:(key:string,signal:AbortSignal)=>Promise<Uint8Array>=defaultGroup){
 let desired=new Map<string,Tile>(),disposed=false;const ready=new Map<string,Uint8Array>(),failed=new Set<string>(),jobs=new Map<string,Promise<void>>();
 const groups=new Map<string,Uint8Array>(),groupJobs=new Map<string,{promise:Promise<Uint8Array>;controller:AbortController}>();
 async function group(key:string){const existing=groups.get(key);if(existing){groups.delete(key);groups.set(key,existing);return existing;}
  const p=groupJobs.get(key);if(p)return p.promise;
  const expected=manifest.groups[key];if(!expected)throw Error('Unknown native forest group');
  const controller=new AbortController(),timeout=AbortSignal.timeout(15000);const signal=AbortSignal.any([controller.signal,timeout]);const promise=Promise.resolve().then(()=>loadGroup(key,signal)).then(async bytes=>{
   if(bytes.length!==expected[0]||await sha256(bytes)!==expected[1])throw Error('Invalid native forest group');
   if(!disposed&&!controller.signal.aborted){groups.set(key,bytes);while(groups.size>MAX_GROUPS)groups.delete(groups.keys().next().value!);}return bytes;
  }).finally(()=>groupJobs.delete(key));groupJobs.set(key,{promise,controller});return promise;
 }
 function pump(){if(disposed)return;
  for(const [id,tile] of desired){if(jobs.size>=MAX_LOADING)return;if(tile.length===3||ready.has(id)||failed.has(id)||jobs.has(id))continue;
   const task=(async()=>{try{const data=await group(tile[2]),start=tile[3],size=tile[4];if(start<0||size<=0||start+size>data.length)throw Error('Invalid tile byte interval');const unpacked=await decompress(data.subarray(start,start+size));if(unpacked.length!==PACKED||await sha256(unpacked)!==tile[5])throw Error('Invalid native forest tile');if(desired.has(id)&&!disposed){ready.set(id,unpacked);changed();}}
    catch{if(desired.has(id)&&!disposed){failed.add(id);changed();}}finally{jobs.delete(id);pump();}})();jobs.set(id,task);
  }
 }
 return {
  /** null means unavailable; known nonforest and source NoData are distinct returned values. */
  query(p:readonly [number,number]):NativeClass|null{const at=nativeIndex(p);if(!at||!desired.has(at.id))return null;if(at.tile.length===3)return classes[at.tile[2]];const bytes=ready.get(at.id);return bytes?nativePackedClass(bytes,at.offset):null;},
  refresh(bounds:NativeBounds|null){if(disposed)return;desired=new Map(desiredTiles(bounds).map(t=>[t[0]+':'+t[1],t]));for(const id of ready.keys())if(!desired.has(id))ready.delete(id);for(const id of failed)if(!desired.has(id))failed.delete(id);pump();},
  coverage(){return {ready:[...desired.entries()].filter(([id,t])=>t.length===3||ready.has(id)).length,pending:[...desired.entries()].filter(([id,t])=>t.length!==3&&!failed.has(id)&&!ready.has(id)).length,failed:failed.size,groups:groups.size,decodedBytes:ready.size*PACKED};},
  dispose(){disposed=true;desired.clear();ready.clear();failed.clear();groups.clear();for(const job of groupJobs.values())job.controller.abort();},
 };
}
export function nativeForestSupport(native:NativeClass|null,coarse:()=>ForestKind|null):ForestKind|null{return native===null?coarse():native==='woodland'||native==='mangrove'?native:null;}
