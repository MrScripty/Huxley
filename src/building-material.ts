/** Procedural visual finishes, not a claim of observed building materials.
 * All pattern images are local 64-pixel powers of two; no external assets.
 */
export const buildingMaterialNotice='Illustrative wall and roof finishes on mapped volumes; surface appearance, roof form and material are not surveyed.';
type RGB=readonly [number,number,number];
type Finish={base:RGB;grain:number;kind:'plaster'|'concrete'|'metal'};
const finishes={
 'wall-cream':{base:[212,198,172],grain:13,kind:'plaster'},
 'wall-grey':{base:[163,172,169],grain:15,kind:'concrete'},
 'wall-sand':{base:[194,173,129],grain:14,kind:'plaster'},
 'wall-red':{base:[173,114,90],grain:12,kind:'plaster'},
 'wall-blue':{base:[129,158,170],grain:11,kind:'plaster'},
 'wall-green':{base:[139,158,126],grain:11,kind:'plaster'},
 'roof-light':{base:[155,163,162],grain:11,kind:'metal'},
 'roof-dark':{base:[104,116,115],grain:8,kind:'metal'},
 'roof-rust':{base:[146,107,86],grain:10,kind:'metal'},
 'roof-concrete':{base:[158,158,145],grain:14,kind:'concrete'},
} as const satisfies Record<string,Finish>;
export type BuildingFinish=keyof typeof finishes;
export const finishNames=Object.keys(finishes) as BuildingFinish[];
export const finishId=(name:BuildingFinish)=>'huxley-building-'+name;
function wave(x:number,y:number){
 // Periodic frequencies ensure the wrap at each tile edge is a smooth texture.
 return (Math.sin(x*.09817477*7+y*.09817477*3)+Math.sin(x*.09817477*15-y*.09817477*17))*.22;
}
const clamp=(n:number)=>Math.max(0,Math.min(255,Math.round(n)));
export function finishImage(name:BuildingFinish){
 const size=64, data=new Uint8Array(size*size*4),f=finishes[name];
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const rolling=Math.sin(x*Math.PI/32*3+y*Math.PI/32)*.24+wave(x,y);
  // Small-scale natural-looking variation; no invented windows, signs, openings or measured seams.
  const metal=f.kind==='metal'?Math.cos(x*Math.PI/4)*12+Math.cos(x*Math.PI/2)*5:0;
  const concrete=f.kind==='concrete'?Math.sin(y*Math.PI/8)*1.8:0;
  const delta=f.grain*rolling+metal+concrete;
  const i=(y*size+x)*4;
  for(let c=0;c<3;c++)data[i+c]=clamp(f.base[c]+delta);
  data[i+3]=255;
 }
 return {width:size,height:size,data};
}
