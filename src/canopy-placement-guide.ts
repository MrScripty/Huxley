import {canopyPlacementGuide} from './el-nido-canopy-placement-data.ts';
export type CrownProxy={center:readonly [number,number];radius:number};
export type CanopyPlacementGuide=(gridX:number,gridY:number)=>CrownProxy|null;
const {width,height,startX,startY,cellSpacingM,unitsPerM}=canopyPlacementGuide;
const bytes=Uint8Array.from(atob(canopyPlacementGuide.dataBase64),c=>c.charCodeAt(0));
/** Historical modeled canopy-surface disk proxies. One bounded deterministic option per original
 *  9 m projected lattice cell. No new procedural trees, no surveyed trunk/crown claims. */
export function modeledCrownProxy(gridX:number,gridY:number):CrownProxy|null{
 const x=gridX-startX,y=gridY-startY;
 if(!Number.isSafeInteger(x)||!Number.isSafeInteger(y)||x<0||y<0||x>=width||y>=height||bytes.length!==width*height*3)return null;
 const i=(y*width+x)*3,dx=bytes[i]/unitsPerM,dy=bytes[i+1]/unitsPerM,radius=bytes[i+2]/unitsPerM;
 if(radius<1.5||radius>4.4||Math.min(dx,dy,cellSpacingM-dx,cellSpacingM-dy)<radius)return null;
 return {center:[gridX*cellSpacingM+dx,gridY*cellSpacingM+dy],radius};
}
