import {canopyGuide} from './el-nido-canopy-guide-data.ts';
const {width,height,origin,blockSpacing,bounds}=canopyGuide;
const R=6378137,DEG=Math.PI/180;
const values=Uint8Array.from(atob(canopyGuide.dataBase64),c=>c.charCodeAt(0));
export type CanopyHeightGuide=(point:readonly [number,number])=>number|null;
export const canopyGuideNotice='El Nido pilot: 2026 Meta/WRI CHMv2 modeled canopy surface heights from 12 Dec 2016 imagery (CC BY 4.0); ~1.17 m native ground sampling, reduced to ~9.4 m blocks for height scale, and conservative native canopy-mask crown placement/width proxies only within previously supported forest. Not observed individual tree or current heights. No new tree positions are observed. Unsupported or obstructed refinements retain original illustrative placement; unsupported heights retain fallback scale; zero means no qualified scale estimate, not absent vegetation.';
export const canopyGuideCenter={lng:119.3915,lat:11.186};
export function modeledCanopyHeight(p:readonly [number,number]):number|null{
 const [lng,lat]=p,[west,south,east,north]=bounds;
 if(!Number.isFinite(lng)||!Number.isFinite(lat)||lng<west||lng>=east||lat<=south||lat>north||values.length!==width*height)return null;
 const col=Math.floor((R*lng*DEG-origin[0])/blockSpacing),row=Math.floor((origin[1]-R*Math.asinh(Math.tan(lat*DEG)))/blockSpacing);
 if(col<0||row<0||col>=width||row>=height)return null;
 const h=values[row*width+col];return h>=3&&h<=50?h:null;
}

export function intersectsCanopyGuide(view:{west:number;south:number;east:number;north:number}){const [west,south,east,north]=bounds;return view.west<east&&view.east>west&&view.south<north&&view.north>south;}
