/** Local-only Terrarium XYZ pack, with one contiguous tile rectangle at a fixed zoom.
 * Metadata describes the user's source; it is not independent survey verification.
 */
export const surveyProtocol='huxley-survey';
export const surveySource='huxley-local-survey';
export const surveyManifestName='survey.json';
export const surveyLimits={tiles:256,bytes:64*1024*1024,tileBytes:512*1024,manifestBytes:16384};
export type SurveyManifest={schemaVersion:1;source:string;license:string;surveyDate:string;verticalDatum:string;nativeSpacingM:number;zoom:number;minX:number;maxX:number;minY:number;maxY:number};
export type SurveyBounds={west:number;south:number;east:number;north:number};
export type SurveyPack={manifest:SurveyManifest;tiles:Map<string,ArrayBuffer>};
const maxLat=85.05112878;
function field(value:unknown,name:string,max:number){if(typeof value!=='string'||!value.trim()||value.length>max)throw Error('Invalid '+name);return value.trim();}
function integer(value:unknown,name:string,min:number,max:number){if(typeof value!=='number'||!Number.isInteger(value)||value<min||value>max)throw Error('Invalid '+name);return value;}
export function validateSurveyManifest(value:unknown):SurveyManifest {
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Invalid survey manifest');
 const v=value as Record<string,unknown>;
 if(v.schemaVersion!==1)throw Error('Unsupported survey schemaVersion');
 const zoom=integer(v.zoom,'zoom (12–19)',12,19),limit=2**zoom-1;
 const minX=integer(v.minX,'minX',0,limit),maxX=integer(v.maxX,'maxX',minX,limit);
 const minY=integer(v.minY,'minY',0,limit),maxY=integer(v.maxY,'maxY',minY,limit);
 const count=(maxX-minX+1)*(maxY-minY+1);
 if(maxX-minX<2||maxY-minY<2||count>surveyLimits.tiles)throw Error('Pack needs a complete 3×3 or larger rectangle, up to 256 tiles');
 if(typeof v.nativeSpacingM!=='number'||!Number.isFinite(v.nativeSpacingM)||v.nativeSpacingM<=0||v.nativeSpacingM>1000)throw Error('Invalid native source spacing in metres');
 const surveyDate=field(v.surveyDate,'survey date',50);
 if(!/^\d{4}(?:-\d{2}(?:-\d{2})?)?$/.test(surveyDate)||!Number.isFinite(Date.parse(surveyDate))||new Date(surveyDate).toISOString().slice(0,surveyDate.length)!==surveyDate)throw Error('Use a year, year-month or full survey date');
 const manifest:SurveyManifest={schemaVersion:1,source:field(v.source,'source',160),license:field(v.license,'license or permission',160),verticalDatum:field(v.verticalDatum,'vertical datum',160),surveyDate,nativeSpacingM:v.nativeSpacingM,zoom,minX,maxX,minY,maxY};
 const bounds=surveyBounds(manifest);
 if(bounds.west<115||bounds.east>122||bounds.south<6||bounds.north>13)throw Error('This viewer accepts local Palawan-region packs only');
 return manifest;
}
const tileLat=(y:number,n:number)=>Math.atan(Math.sinh(Math.PI*(1-2*y/n)))*180/Math.PI;
export function surveyBounds(m:SurveyManifest,pad=0):SurveyBounds{
 const n=2**m.zoom;
 return {west:(m.minX+pad)/n*360-180,east:(m.maxX+1-pad)/n*360-180,north:tileLat(m.minY+pad,n),south:tileLat(m.maxY+1-pad,n)};
}
/** Leave a full tile margin: renderer can fetch neighbors without displaying a
 * zero-height placeholder at the surveyed edge. No mixed source vertical datums. */
export function insideSurveyView(m:SurveyManifest,b:SurveyBounds,zoom:number):boolean{
 const c=surveyBounds(m,1);
 return Number.isFinite(zoom)&&zoom>=m.zoom+1&&[b.west,b.east,b.north,b.south].every(Number.isFinite)&&b.south>=-maxLat&&b.north<=maxLat&&b.west<b.east&&b.south<b.north&&b.west>=c.west&&b.east<=c.east&&b.south>=c.south&&b.north<=c.north;
}
export const surveyTileKey=(z:number,x:number,y:number)=>`${z}/${x}/${y}.png`;
export function expectedSurveyTiles(m:SurveyManifest){const keys:string[]=[];for(let x=m.minX;x<=m.maxX;x++)for(let y=m.minY;y<=m.maxY;y++)keys.push(surveyTileKey(m.zoom,x,y));return keys;}
export function parseSurveyRequest(url:string):string|null {
 const match=/^huxley-survey:\/\/(\d{1,2})\/(\d{1,6})\/(\d{1,6})\.png$/.exec(url);return match?surveyTileKey(Number(match[1]),Number(match[2]),Number(match[3])):null;
}
/** Reject unexpected color mapping/profile/alpha; Terrarium byte channels are
 * elevations, not photographic color. Every tile must be 256×256 8-bit RGB/RGBA. */
export function validateSurveyPngHeader(buffer:ArrayBuffer):void {
 const bytes=new Uint8Array(buffer),view=new DataView(buffer);
 if(bytes.length<45||bytes.length>surveyLimits.tileBytes||![137,80,78,71,13,10,26,10].every((n,i)=>bytes[i]===n))throw Error('Invalid PNG tile size/signature');
 let offset=8,header=false,ended=false,idat=false;
 while(offset+12<=bytes.length){
  const length=view.getUint32(offset),kind=String.fromCharCode(...bytes.slice(offset+4,offset+8)),data=offset+8;
  if(length>bytes.length-data-4)throw Error('Truncated PNG tile');
  if(!header){
   if(kind!=='IHDR'||length!==13||view.getUint32(data)!==256||view.getUint32(data+4)!==256||bytes[data+8]!==8||![2,6].includes(bytes[data+9])||bytes[data+10]||bytes[data+11]||bytes[data+12])throw Error('Tile must be a non-interlaced 256×256 8-bit RGB/RGBA PNG');
   header=true;
  }else if(kind==='IDAT'){idat=true;}
  else if(kind==='IEND'){if(length!==0||!idat)throw Error('Invalid PNG end');ended=true;offset=data+length+4;break;}
  else if(kind==='IHDR'||['gAMA','cHRM','iCCP','sRGB','cICP','sBIT','tRNS','acTL','fcTL','fdAT'].includes(kind)||kind[0]===kind[0].toUpperCase())throw Error('Unsupported PNG color transform, animation or critical chunk');
  offset=data+length+4;
 }
 if(!header||!ended||offset!==bytes.length)throw Error('Incomplete PNG tile');
}
type LocalFile=Pick<File,'name'|'size'|'text'|'arrayBuffer'|'webkitRelativePath'>;
/** Validate all files before activating. User-selected directory bytes never leave the browser. */
export async function readSurveyPack(files:readonly LocalFile[],validatePixels:(buffer:ArrayBuffer)=>Promise<void>=validateSurveyPixels):Promise<SurveyPack>{
 if(files.length<10||files.length>surveyLimits.tiles+1)throw Error('Choose a directory containing survey.json and its complete set of PNG tiles');
 const manifests=files.filter(f=>f.name===surveyManifestName&&f.webkitRelativePath.split('/').length===2);
 if(manifests.length!==1)throw Error('Expected one survey.json in the selected directory root');
 const manifestFile=manifests[0];if(manifestFile.size>surveyLimits.manifestBytes)throw Error('Survey manifest is too large');
 const manifest=validateSurveyManifest(JSON.parse(await manifestFile.text())),root=manifestFile.webkitRelativePath.split('/')[0]+'/';
 const expected=new Set(expectedSurveyTiles(manifest)),tiles=new Map<string,ArrayBuffer>();let total=0;
 for(const file of files){if(file===manifestFile)continue;
  if(!file.webkitRelativePath.startsWith(root))throw Error('Unexpected file outside selected pack');
  const key=file.webkitRelativePath.slice(root.length);
  if(!expected.has(key)||tiles.has(key)||file.size>surveyLimits.tileBytes)throw Error('Unexpected, duplicate or oversized tile: '+key);
  total+=file.size;if(total>surveyLimits.bytes)throw Error('Pack exceeds 64 MiB');
  const bytes=await file.arrayBuffer();if(bytes.byteLength!==file.size)throw Error('Tile size changed');
  validateSurveyPngHeader(bytes);await validatePixels(bytes);tiles.set(key,bytes);
 }
 if(tiles.size!==expected.size)throw Error('Pack has missing tiles; all rectangle tiles are required');
 return {manifest,tiles};
}
async function validateSurveyPixels(buffer:ArrayBuffer){
 const bitmap=await createImageBitmap(new Blob([buffer],{type:'image/png'}),{colorSpaceConversion:'none',premultiplyAlpha:'none'});
 try{
  if(bitmap.width!==256||bitmap.height!==256)throw Error('Unexpected decoded tile size');
  const canvas=document.createElement('canvas');canvas.width=canvas.height=256;const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)throw Error('PNG decoding unavailable');
  ctx.drawImage(bitmap,0,0);const data=ctx.getImageData(0,0,256,256).data;
  for(let i=3;i<data.length;i+=4)if(data[i]!==255)throw Error('Tiles contain NoData/transparent pixels; no validated coverage');
 }finally{bitmap.close();}
}
