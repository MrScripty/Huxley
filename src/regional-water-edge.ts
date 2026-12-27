/** Display-only WebP alpha replacement. Original RGB VP8 bitstream and analytical sources remain untouched. */
import {sentinelRegionalTiles} from './sentinel-regional-images.ts';
export const regionalWaterEdgeTiles=[
 {
  "id": "N08E117",
  "width": 1258,
  "height": 1023,
  "alphaBytes": 2569,
  "alphaSHA256": "e9e518e80e53e9efcaff2d2aa906e13addbcdb4308e75228345f27132f18f75d",
  "originalBytes": 109350,
  "displayBytes": 110858,
  "displaySHA256": "d464f9979e8b6a9de61c0b0276b9ecf216c72068e6b8d261ce6070d8d4386822"
 },
 {
  "id": "N08E118",
  "width": 117,
  "height": 197,
  "alphaBytes": 158,
  "alphaSHA256": "076e656150bcee0856b7747360d95333f3662adfe0386556ebf1a78a8a79754e",
  "originalBytes": 2336,
  "displayBytes": 2520,
  "displaySHA256": "7c7ae15fe4cc36ff3e0a4d8bb19bb1a39ec21689eda571b995eed13a671e4972"
 },
 {
  "id": "N09E117",
  "width": 586,
  "height": 440,
  "alphaBytes": 419,
  "alphaSHA256": "0060497262ea71c7bd7ad47563e9c0bb9198c94a4a29fcd473b47886e9204578",
  "originalBytes": 30144,
  "displayBytes": 30506,
  "displaySHA256": "9839bcf3d4508be250f5aff2a4281860326893a20eac5eb708e48144331f8215"
 },
 {
  "id": "N09E118",
  "width": 1500,
  "height": 1500,
  "alphaBytes": 4330,
  "alphaSHA256": "7503a08ec9ae9c8e2c3dbc7e29e08b28c6203e48feac5b9c687805cea02831b7",
  "originalBytes": 128516,
  "displayBytes": 132510,
  "displaySHA256": "4ef9dd2c0c68d85442e6d4c8a1dc041313c6a0b4e5a5b2ed7a6051a769da1217"
 },
 {
  "id": "N10E118",
  "width": 552,
  "height": 636,
  "alphaBytes": 935,
  "alphaSHA256": "b1011a347e22cfbda4d2a3c1157276defe8c14112ffb67a6a6bd48aff14a524c",
  "originalBytes": 23366,
  "displayBytes": 24232,
  "displaySHA256": "87fa41842f4b2cfd6070556304594659f314a849af9d826748256b8051649362"
 },
 {
  "id": "N10E119",
  "width": 1023,
  "height": 1500,
  "alphaBytes": 2590,
  "alphaSHA256": "ad792af83fda20c48d848b8729eb59e37e5c5e0f2aab6f9d1f8b5b60e4c4555c",
  "originalBytes": 142960,
  "displayBytes": 145338,
  "displaySHA256": "4d8e7f2fbbcb1aa47b94404f5c69247afd335dc63a6b75abf45cb151ebdd22c0"
 },
 {
  "id": "N11E119",
  "width": 433,
  "height": 657,
  "alphaBytes": 803,
  "alphaSHA256": "ee4d494822b2ecb365d0fb0599265daefbea2d01739fbca203d1b4c90ca5fe2b",
  "originalBytes": 36362,
  "displayBytes": 37112,
  "displaySHA256": "81dd0af87b6d9b2c13f0786c18058173bf7fee3845a725a840d049073d983a14"
 }
] as const;
const four=(bytes:Uint8Array,offset:number)=>String.fromCharCode(...bytes.subarray(offset,offset+4));
const sha=async(bytes:Uint8Array)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new Uint8Array(bytes)))).map(v=>v.toString(16).padStart(2,'0')).join('');
export async function requireRegionalWaterEdgeDigest(bytes:Uint8Array,expected:string):Promise<void>{
 if(await sha(bytes)!==expected)throw Error('Regional image integrity failed');
}
/** Strictly accepts the two actual source forms: VP8 or VP8X, ALPH, VP8.
 * Preserve every color bit, require bounds/padding/unique alpha, and reject all
 * unexpected structures rather than trying to repair other WebP variants. */
export function replaceRegionalWebpAlpha(original:Uint8Array,alpha:Uint8Array,width:number,height:number):Uint8Array<ArrayBuffer>{
 if(original.length<20||four(original,0)!=='RIFF'||four(original,8)!=='WEBP'||!alpha.length||
    !Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>16777216||height>16777216)throw Error('Invalid WebP header');
 const dv=new DataView(original.buffer,original.byteOffset,original.byteLength);if(dv.getUint32(4,true)!==original.length-8)throw Error('Invalid RIFF length');
 const chunks:{name:string;bytes:Uint8Array}[]=[];
 for(let o=12;o<original.length;){if(o+8>original.length)throw Error('Truncated WebP chunk header');
  const name=four(original,o),n=dv.getUint32(o+4,true),end=o+8+n,padded=end+(n%2);
  if(padded>original.length||(n%2&&original[end]!==0))throw Error('Invalid WebP chunk size or padding');
  chunks.push({name,bytes:original.subarray(o,padded)});o=padded;
 }
 const form=chunks.map(c=>c.name).join(',');
 if(form!=='VP8 '&&form!=='VP8X,ALPH,VP8 ')throw Error('Unexpected or duplicate WebP chunks');
 const vp8=chunks[chunks.length-1].bytes;
 if(vp8.length<18||vp8[11]!==0x9d||vp8[12]!==1||vp8[13]!==0x2a||
    ((vp8[14]|vp8[15]<<8)&0x3fff)!==width||((vp8[16]|vp8[17]<<8)&0x3fff)!==height)throw Error('Unexpected WebP dimensions');
 let ext:Uint8Array;
 if(form==='VP8X,ALPH,VP8 '){
  ext=chunks[0].bytes;
  if(ext.length!==18||dv.getUint32(16,true)!==10||ext[8]!==16||ext[9]||ext[10]||ext[11]||
     (ext[12]|ext[13]<<8|ext[14]<<16)!==width-1||(ext[15]|ext[16]<<8|ext[17]<<16)!==height-1)throw Error('Unexpected extended WebP header');
 }else{
  ext=new Uint8Array([86,80,56,88,10,0,0,0,16,0,0,0,(width-1)&255,((width-1)>>8)&255,((width-1)>>16)&255,(height-1)&255,((height-1)>>8)&255,((height-1)>>16)&255]);
 }
 const result=new Uint8Array(12+ext.length+8+alpha.length+(alpha.length%2)+vp8.length);result.set(original.subarray(0,12));
 const view=new DataView(result.buffer);view.setUint32(4,result.length-8,true);result.set(ext,12);
 const x=12+ext.length;result.set([65,76,80,72],x);view.setUint32(x+4,alpha.length,true);result.set(alpha,x+8);result.set(vp8,x+8+alpha.length+(alpha.length%2));
 return result;
}
/** Lazily fetch only the replacement alpha. No canvas, decode or encode on the
 * main thread. Every byte of source and assembled display is digest-verified. */
export async function featherRegionalWaterEdge(id:string,image:string):Promise<string>{
 const meta=regionalWaterEdgeTiles.find(t=>t.id===id),source=sentinelRegionalTiles.find(t=>t.id===id);
 if(!meta||!source||typeof document==='undefined')return image;
 try{
  const response=await fetch(new URL('data/regional-water-edge/'+id+'.alpha',document.baseURI));
  if(!response.ok)throw Error('Display alpha unavailable');
  const alpha=new Uint8Array(await response.arrayBuffer());if(alpha.length!==meta.alphaBytes)throw Error('Display alpha length changed');
  await requireRegionalWaterEdgeDigest(alpha,meta.alphaSHA256);
  const prefix='data:image/webp;base64,';if(!image.startsWith(prefix))throw Error('Unexpected source image');
  const original=Uint8Array.from(atob(image.slice(prefix.length)),v=>v.charCodeAt(0));if(original.length!==meta.originalBytes)throw Error('Source bytes changed');
  await requireRegionalWaterEdgeDigest(original,source.sha256);
  const display=replaceRegionalWebpAlpha(original,alpha,meta.width,meta.height);if(display.length!==meta.displayBytes)throw Error('Assembled display length changed');
  await requireRegionalWaterEdgeDigest(display,meta.displaySHA256);
  return URL.createObjectURL(new Blob([display],{type:'image/webp'}));
 }catch{return image;}
}
