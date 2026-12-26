/** Actual GEBCO 2026 signed source sample, separate from Huxley's terrain DEM. */
export const offshoreGrid={west:116.5,east:120.5,south:8,north:12.5,width:480,height:540,spacing:1/120} as const;
export const offshoreExamples={lng:117.8,lat:10.7} as const;
const missing=-32767;
const sourceTypes:Record<number,string>={
 11:'11 · Multibeam echosounder (direct source-type class)',
 14:'14 · Electronic navigational chart sounding (direct source-type class)',
 16:'16 · Optical light sensor depth (direct source-type class)',
 17:'17 · Combination of direct measurement methods (direct source-type class)',
 40:'40 · Predicted/interpolated using satellite-derived gravity (indirect)',
 44:'44 · Mixed measured/derived source; sounding-constrained gravity-guided interpolation (indirect)',
};
export const depthBands=[
 {max:100,color:[101,195,193],label:'20–100 m'},
 {max:500,color:[38,138,159],label:'101–500 m'},
 {max:1000,color:[27,102,146],label:'501–1,000 m'},
 {max:2000,color:[32,65,119],label:'1,001–2,000 m'},
 {max:Infinity,color:[39,32,78],label:'Over 2,000 m'},
] as const;
export function parseOffshoreGrid(buffer:ArrayBuffer){
 const cells=offshoreGrid.width*offshoreGrid.height;
 if(buffer.byteLength!==cells*3)throw Error('Unexpected offshore asset length.');
 const raw=new DataView(buffer);
 const elevations=new Int16Array(cells),types=new Uint8Array(cells);
 for(let i=0;i<cells;i++){
  const e=raw.getInt16(i*2,true),t=raw.getUint8(cells*2+i);
  if(!((e===missing&&t===127)||(e<=-20&&e>-32767&&Object.hasOwn(sourceTypes,t))))throw Error('Invalid signed offshore source cell.');
  elevations[i]=e;types[i]=t;
 }
 return {elevations,types};
}
export type OffshoreGrid=ReturnType<typeof parseOffshoreGrid>;
export function offshoreCell(data:OffshoreGrid,column:number,row:number){
 if(!Number.isInteger(column)||!Number.isInteger(row)||column<0||column>=offshoreGrid.width||row<0||row>=offshoreGrid.height)return null;
 const i=row*offshoreGrid.width+column,e=data.elevations[i],tid=data.types[i];
 if(e===missing)return null;
 return {elevation:e,depth:-e,tid,sourceType:sourceTypes[tid],sourceLng:offshoreGrid.west+(column+.75)*offshoreGrid.spacing,sourceLat:offshoreGrid.north-(row+.75)*offshoreGrid.spacing};
}
export function sampleOffshore(data:OffshoreGrid,point:{lng:number,lat:number}){
 if(!Number.isFinite(point.lng)||!Number.isFinite(point.lat)||point.lng<offshoreGrid.west||point.lng>=offshoreGrid.east||point.lat<=offshoreGrid.south||point.lat>offshoreGrid.north)return null;
 // Multiply before flooring, avoiding division by an inexact reciprocal.
 return offshoreCell(data,Math.floor((point.lng-offshoreGrid.west)*120),Math.floor((offshoreGrid.north-point.lat)*120));
}
const mercator=(lat:number)=>Math.log(Math.tan(Math.PI/4+lat*Math.PI/360));
/** MapLibre ImageSource projects rows in Mercator; nearest source row, never interpolated. */
export function projectedOffshoreRow(textureRow:number){
 const north=mercator(offshoreGrid.north),south=mercator(offshoreGrid.south);
 const y=north+(south-north)*(textureRow+.5)/offshoreGrid.height;
 const lat=(Math.atan(Math.exp(y))-Math.PI/4)*360/Math.PI;
 return Math.min(offshoreGrid.height-1,Math.max(0,Math.floor((offshoreGrid.north-lat)*120)));
}
