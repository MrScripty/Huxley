/** Display-only mask. Original WebP and all analytical assets remain untouched. */
export const regionalWaterEdgeTiles=[
  {
    "id": "N08E117",
    "width": 1258,
    "height": 1023,
    "changed": 11189,
    "maskSHA256": "57294515a6a618e76990d0a10d2980c52f5329101cbb017087a29cfb41b84a6c",
    "gzipBytes": 3623
  },
  {
    "id": "N08E118",
    "width": 117,
    "height": 197,
    "changed": 1243,
    "maskSHA256": "fb674ec11f76926e25c598935be5a8f67d09ec1e46639dec8555d4c3fa8b48e1",
    "gzipBytes": 282
  },
  {
    "id": "N09E117",
    "width": 586,
    "height": 440,
    "changed": 1916,
    "maskSHA256": "039c552e4b7b7ff65222be615514bf6639bf94b442d53f1c2124fa765832f205",
    "gzipBytes": 792
  },
  {
    "id": "N09E118",
    "width": 1500,
    "height": 1500,
    "changed": 42413,
    "maskSHA256": "300c2afa71efb2ef4ecedbf0800f9230ed8c9b8bb2d0848b81a5ea32fe47d84e",
    "gzipBytes": 9844
  },
  {
    "id": "N09E119",
    "width": 54,
    "height": 24,
    "changed": 0,
    "maskSHA256": "c561f0815fecaf74a2f375f05e41536825cb806926c37431f0ba2657999bdba5",
    "gzipBytes": 32
  },
  {
    "id": "N10E118",
    "width": 552,
    "height": 636,
    "changed": 14981,
    "maskSHA256": "cf2f9f0821c9d90b54df1ff47e5ce968235df05ca1e5691861a37670a87062f6",
    "gzipBytes": 2335
  },
  {
    "id": "N10E119",
    "width": 1023,
    "height": 1500,
    "changed": 21248,
    "maskSHA256": "89e3edd9193f0bca4d16d00caf56d880ec0f2748d74db3d0c90f752c6cc17dba",
    "gzipBytes": 5130
  },
  {
    "id": "N11E119",
    "width": 433,
    "height": 657,
    "changed": 7886,
    "maskSHA256": "809b13e9224b8690b8a5e56322484c6f3c2277e647f8e1b01d427f0a5f852756",
    "gzipBytes": 1479
  }
] as const;
export function applyRegionalWaterEdgeAlpha(rgba:Uint8ClampedArray,mask:Uint8Array):void{
 if(rgba.length!==mask.length*4)throw Error('Invalid offshore display mask dimensions');
 // Multipliers are 255 everywhere except source-confirmed, valid exterior water.
 // Keep all RGB bytes, all original NoData and all nonqualified alpha unchanged.
 for(let i=0;i<mask.length;i++)if(mask[i]!==255)rgba[4*i+3]=Math.round(rgba[4*i+3]*mask[i]/255);
}
/** On first regional image load only, lazily decode the original and its tiny mask.
 * A missing, mismatched or unsupported mask fails back to the exact source image. */
export async function verifyRegionalWaterEdgeMask(mask:Uint8Array,meta:{width:number;height:number;maskSHA256:string}):Promise<void>{
 if(mask.length!==meta.width*meta.height)throw Error('Display mask dimensions changed');
 const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new Uint8Array(mask)))).map(v=>v.toString(16).padStart(2,'0')).join('');
 if(sha!==meta.maskSHA256)throw Error('Display mask integrity failed');
}
export async function featherRegionalWaterEdge(id:string,image:string):Promise<string>{
 const meta=regionalWaterEdgeTiles.find(t=>t.id===id);
 if(!meta||!meta.changed||typeof document==='undefined')return image;
 try{
  const response=await fetch(new URL('data/regional-water-edge/'+id+'.bin.gz',document.baseURI));
  if(!response.ok||!response.body)throw Error('Display mask unavailable');
  const mask=new Uint8Array(await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  await verifyRegionalWaterEdgeMask(mask,meta);
  const b=await createImageBitmap(await(await fetch(image)).blob());
  try{
   if(b.width!==meta.width||b.height!==meta.height)throw Error('Source dimensions changed');
   const canvas=document.createElement('canvas');canvas.width=b.width;canvas.height=b.height;
   const ctx=canvas.getContext('2d');if(!ctx)throw Error('Display canvas unavailable');
   ctx.drawImage(b,0,0);const pixels=ctx.getImageData(0,0,b.width,b.height);
   applyRegionalWaterEdgeAlpha(pixels.data,mask);ctx.putImageData(pixels,0,0);
   const png=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('Display encoding failed')),'image/png'));
   // Avoid a JS-resident base64 copy; MapLibre will take ownership of the image
   // bytes. Installer revokes this transient URL once source upload completes.
   return URL.createObjectURL(png);
  }finally{b.close();}
 }catch{return image;}
}
