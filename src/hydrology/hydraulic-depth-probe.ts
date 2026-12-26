import type {Point} from '../geo';

export interface HydraulicDepthSnapshot {
 width:number;height:number;depthM:Float64Array;bedM:Float64Array;
 elapsedS:number;durationS:number;complete:boolean;
 center:(col:number,row:number)=>Point;source:string;
}
export function depthCell(snapshot:HydraulicDepthSnapshot,row:number,col:number){
 if(!Number.isInteger(row)||!Number.isInteger(col)||row<1||row>snapshot.height||col<1||col>snapshot.width)return;
 const i=(row-1)*snapshot.width+col-1;
 const depth=snapshot.depthM[i],bed=snapshot.bedM[i],point=snapshot.center(col-1,row-1);
 const known=Number.isFinite(depth)&&depth>=0&&Number.isFinite(bed);
 return {point,depth:known?depth:undefined,bed:known?bed:undefined,
  kind:!known?'unknown':depth===0?'dry':'wet'};
}
export function canvasDepthCell(width:number,height:number,x:number,y:number){
 if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||y<0||x>=1||y>=1)return;
 return {row:Math.floor(y*height)+1,col:Math.floor(x*width)+1};
}
export function mountHydraulicDepthProbe(section:HTMLElement,canvas:HTMLCanvasElement,isCurrent:()=>boolean){
 const box=document.createElement('fieldset');
 box.innerHTML='<legend>Inspect modeled depth cell</legend><p>Use arrow keys in the numbered fields or select a cell on the depth image. Rows increase southward and columns eastward, starting at 1.</p><label>Depth grid row <input data-depth-row type="number" min="1" step="1" value="1"></label><label>Depth grid column <input data-depth-col type="number" min="1" step="1" value="1"></label><p data-depth-reading role="status" aria-live="polite"></p>';
 canvas.insertAdjacentElement('afterend',box);
 const row=box.querySelector<HTMLInputElement>('[data-depth-row]')!,col=box.querySelector<HTMLInputElement>('[data-depth-col]')!,status=box.querySelector<HTMLElement>('[data-depth-reading]')!;
 let snapshot:HydraulicDepthSnapshot|undefined;
 function clear(){snapshot=undefined;box.disabled=true;status.textContent='No current scenario to inspect.';}
 function read(){
  if(!snapshot||!isCurrent())return;
  const s=snapshot, cell=depthCell(s,Number(row.value),Number(col.value));
  if(!cell){status.textContent='Choose a whole row and column inside this grid.';return;}
  const position=`Row ${row.value}, column ${col.value}; source cell centre ${cell.point.lat.toFixed(6)}, ${cell.point.lng.toFixed(6)}.`;
  const time=`${s.complete?'Completed scenario':'Incomplete scenario, partial result'} at ${(s.elapsedS/60).toFixed(2)} of ${(s.durationS/60).toFixed(2)} min.`;
  const measurement=cell.kind==='unknown'?'Unknown terrain/depth; not an observed dry cell.':cell.kind==='dry'?`Modeled dry cell (0 m depth); sampled DEM ${cell.bed!.toFixed(2)} m.`:`Modeled water depth ${cell.depth!<0.001?'<0.001':cell.depth!.toFixed(3)} m; sampled DEM ${cell.bed!.toFixed(2)} m.`;
  status.textContent=`${position} ${measurement} ${time} Numerical scenario only; coordinates identify the sampled cell, not survey precision. ${s.source}`;
 }
 row.addEventListener('input',read);col.addEventListener('input',read);
 canvas.addEventListener('click',event=>{
  if(!snapshot||!isCurrent())return;
  const b=canvas.getBoundingClientRect();if(b.width<=0||b.height<=0)return;
  const cell=canvasDepthCell(snapshot.width,snapshot.height,(event.clientX-b.left)/b.width,(event.clientY-b.top)/b.height);
  if(!cell)return;
  row.value=String(cell.row);col.value=String(cell.col);read();
 });
 clear();
 return {clear,setResult(s:HydraulicDepthSnapshot){
  if(!Number.isInteger(s.width)||!Number.isInteger(s.height)||s.width<1||s.height<1||s.depthM.length!==s.width*s.height||s.bedM.length!==s.depthM.length){clear();return;}
  snapshot=s;row.max=String(s.height);col.max=String(s.width);
  row.value=String(Math.ceil(s.height/2));col.value=String(Math.ceil(s.width/2));box.disabled=false;read();
 }};
}
