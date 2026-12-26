import type {Geometry,Position} from 'geojson';
export type XY=readonly [number,number];
type Segment={a:XY;b:XY;minX:number;minY:number;maxX:number;maxY:number;buffer:number};
const R=6378137,DEG=Math.PI/180,BUCKET=32,MAX_SEGMENTS=120000,MAX_BUCKETS_PER_SEGMENT=64;
export const visualRoadClearanceM=4;
function project(p:Position):XY|null{
 const [lon,lat]=p;if(!Number.isFinite(lon)||!Number.isFinite(lat)||Math.abs(lon)>180||Math.abs(lat)>=85)return null;
 return [R*lon*DEG,R*Math.asinh(Math.tan(lat*DEG))];
}
function distance(p:XY,a:XY,b:XY){const dx=b[0]-a[0],dy=b[1]-a[1],den=dx*dx+dy*dy,t=den?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/den)):0;return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy);}
/** Bounded broad-phase grid for clearance against exact projected polygon rings and mapped road lines.
 *  Road clearance is a conservative illustrative buffer around mapped centre lines, not measured widths.
 *  If source geometry exceeds the budget or is malformed, optional refinement fails closed. */
export function crownClearance(obstacles:readonly {geometry:Geometry}[]){
 const cells=new Map<string,Segment[]>(),wide:Segment[]=[];let segments=0,valid=true;
 function line(raw:Position[],buffer:number){
  for(let i=1;i<raw.length;i++){
   const a=project(raw[i-1]),b=project(raw[i]);if(!a||!b||++segments>MAX_SEGMENTS){valid=false;return;}
   const segment={a,b,buffer,minX:Math.min(a[0],b[0]),minY:Math.min(a[1],b[1]),maxX:Math.max(a[0],b[0]),maxY:Math.max(a[1],b[1])};
   const [x0,y0,x1,y1]=[segment.minX,segment.minY,segment.maxX,segment.maxY].map(v=>Math.floor(v/BUCKET));
   if((x1-x0+1)*(y1-y0+1)>MAX_BUCKETS_PER_SEGMENT){wide.push(segment);continue;}
   for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++){const key=x+':'+y,bucket=cells.get(key);if(bucket)bucket.push(segment);else cells.set(key,[segment]);}
  }
 }
 for(const {geometry:g} of obstacles){if(!valid)break;
  if(g.type==='Polygon')for(const r of g.coordinates){line(r,0);if(!valid)break;}
  else if(g.type==='MultiPolygon')for(const p of g.coordinates){for(const r of p){line(r,0);if(!valid)break;}if(!valid)break;}
  else if(g.type==='LineString')line(g.coordinates,visualRoadClearanceM);
  else if(g.type==='MultiLineString')for(const l of g.coordinates){line(l,visualRoadClearanceM);if(!valid)break;}
 }
 const close=(s:Segment,p:XY,r:number)=>p[0]>=s.minX-r-s.buffer&&p[0]<=s.maxX+r+s.buffer&&p[1]>=s.minY-r-s.buffer&&p[1]<=s.maxY+r+s.buffer&&distance(p,s.a,s.b)<r+s.buffer;
 return (point:XY,radius:number)=>{
  if(!valid||!Number.isFinite(radius)||radius<0||radius>12)return false;
  if(wide.some(s=>close(s,point,radius)))return false;
  const d=radius+visualRoadClearanceM,x0=Math.floor((point[0]-d)/BUCKET),x1=Math.floor((point[0]+d)/BUCKET),y0=Math.floor((point[1]-d)/BUCKET),y1=Math.floor((point[1]+d)/BUCKET);
  for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++)if(cells.get(x+':'+y)?.some(s=>close(s,point,radius)))return false;
  return true;
 };
}
