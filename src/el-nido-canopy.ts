import {canopySample} from './el-nido-canopy-data.ts';
import type {Point} from './geo';
const R=6378137,rad=Math.PI/180;
const W=canopySample.width,H=canopySample.height;
const sample=Uint8Array.from(atob(canopySample.dataBase64),c=>c.charCodeAt(0));
if(sample.length!==W*H)throw Error('Unexpected canopy sample dimensions');
export function cellAt(point:Point):{row:number;column:number;metres:number}|null{
 const [west,south,east,north]=canopySample.bounds;
 if(!Number.isFinite(point.lng)||!Number.isFinite(point.lat)||point.lng<west||point.lng>=east||point.lat<=south||point.lat>north)return null;
 const x=R*point.lng*rad,y=R*Math.log(Math.tan(Math.PI/4+point.lat*rad/2));
 const column=Math.floor((x-canopySample.origin[0])/canopySample.spacing),row=Math.floor((canopySample.origin[1]-y)/canopySample.spacing);
 if(row<0||column<0||row>=H||column>=W)return null;
 return {row,column,metres:sample[row*W+column]};
}
export function canopyCell(row:number,column:number){return Number.isInteger(row)&&Number.isInteger(column)&&row>=0&&column>=0&&row<H&&column<W?sample[row*W+column]:null;}
export function canopySummary(){let positive=0,max=0;const histogram=[0,0,0,0,0];for(const v of sample){if(v>0)positive++;max=Math.max(max,v);histogram[v===0?0:v<=3?1:v<=6?2:v<=10?3:4]++;}return {count:sample.length,positive,max,histogram};}
export function mountCanopyPreview(container:HTMLElement,point:()=>Point){
 const panel=document.createElement('section');panel.innerHTML='<h2>El Nido modeled canopy height</h2><p>Historical local sample from imagery acquired 12 Dec 2016 (Meta/WRI 2024 model). Native ~1.17 m ground sampling, not surveyed individual tree heights, current vegetation or species/location observations. Source does not declare NoData; zero means reported zero and is not proof of absent trees. Coverage limited to this 128 × 128 crop.</p><canvas width="128" height="128" role="img" aria-label="North-up El Nido modeled canopy heights; darker cells have lower predicted height" data-canopy-grid style="width:100%;max-width:280px;image-rendering:pixelated"></canvas><p class="muted" data-canopy-summary></p><p role="status" data-canopy-probe></p><p>Dark: reported zero · green: modeled height, up to 16 m. © Meta and World Resources Institute, 2024. Source imagery © 2016 Maxar. <a href="https://registry.opendata.aws/dataforgood-fb-forests/" target="_blank" rel="noopener noreferrer">CC BY 4.0 dataset and methods</a>.</p>';
 container.append(panel);const canvas=panel.querySelector<HTMLCanvasElement>('[data-canopy-grid]')!,ctx=canvas.getContext('2d'),status=panel.querySelector<HTMLElement>('[data-canopy-probe]')!,summary=canopySummary();
 panel.querySelector<HTMLElement>('[data-canopy-summary]')!.textContent=summary.positive.toLocaleString()+'/'+summary.count.toLocaleString()+' cells with reported positive modeled heights; max '+summary.max+' m. Cell bins 0 / 1–3 / 4–6 / 7–10 / >10 m: '+summary.histogram.join(' / ')+'.';
 if(ctx){const data=ctx.createImageData(W,H);sample.forEach((v,i)=>{const j=i*4;data.data[j]=v===0?24:Math.min(255,34+v*9);data.data[j+1]=v===0?36:Math.min(255,62+v*11);data.data[j+2]=v===0?32:Math.min(255,31+v*3);data.data[j+3]=255;});ctx.putImageData(data,0,0);}
 const changed=()=>{const cell=cellAt(point());status.textContent=cell?'Selected location: '+cell.metres+' m modeled canopy height, source cell row '+cell.row+', column '+cell.column+'.':'Selected location is outside this historical sample; no estimate available.';};changed();
 return {pointChanged:changed};
}
