import type {FeatureCollection,Feature,Polygon,MultiPolygon,Position} from 'geojson';
export type CatchmentProperties={New_Name:string; Catch_area:number;Catch_elev:number;Catch_slp:number;Catch_hyp:number;Catch_comp:number;Max_s_ord:number;Tot_s_len:number;Mean_s_len:number;Trnk_s_len:number;Mean_s_slp:number;Drainage_D:number;Catch_rel:number;sourceFid:number;example:[number,number]};
export type Catchment=Feature<Polygon|MultiPolygon,CatchmentProperties>;
export type Catchments=FeatureCollection<Polygon|MultiPolygon,CatchmentProperties>;
export const catchmentSource={citation:'Boothroyd et al. (2023), University of Glasgow',url:'https://doi.org/10.5525/gla.researchdata.1396',license:'https://creativecommons.org/licenses/by/4.0/',paper:'https://doi.org/10.1371/journal.pone.0281933'} as const;
const known={116:'Rizal',117:'Ilian',118:'Roxas'} as Record<number,string>;
function coordinate(p:unknown):p is Position{return Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&p[0]>=116.5&&p[0]<=120.5&&p[1]>=8&&p[1]<=12.5;}
const ring=(r:unknown):r is Position[]=>Array.isArray(r)&&r.length>=4&&r.every(coordinate)&&r[0][0]===r.at(-1)![0]&&r[0][1]===r.at(-1)![1];
const polygon=(p:unknown):p is Position[][]=>Array.isArray(p)&&p.length>0&&p.every(ring);
const numberFields=['Catch_area','Catch_elev','Catch_slp','Catch_hyp','Catch_comp','Max_s_ord','Tot_s_len','Mean_s_len','Trnk_s_len','Mean_s_slp','Drainage_D','Catch_rel'] as const;
export function parseModeledCatchments(value:unknown):Catchments{
 const v=value as Catchments;
 if(v?.type!=='FeatureCollection'||!Array.isArray(v.features)||v.features.length!==3)throw Error('Unexpected model polygon collection.');
 const seen=new Set<number>();
 for(const f of v.features){
  const p=f?.properties,g=f?.geometry;
  if(f?.type!=='Feature'||!p||!g||!known[p.sourceFid]||known[p.sourceFid]!==p.New_Name||p.sourceFid!==f.id||seen.has(p.sourceFid)||!numberFields.every(k=>Number.isFinite(p[k])&&p[k]>=0)||p.Catch_area<=250||!coordinate(p.example))throw Error('Invalid model source record.');
  if(!(g.type==='Polygon'&&polygon(g.coordinates)||g.type==='MultiPolygon'&&Array.isArray(g.coordinates)&&g.coordinates.length>0&&g.coordinates.every(polygon)))throw Error('Invalid model polygon.');
  seen.add(p.sourceFid);
 }
 return v;
}
/** Three-way ray test; a point on a generalized edge is uncertain rather than assigned. */
function ringHit(r:Position[],x:number,y:number):'inside'|'outside'|'edge'{
 let inside=false;
 for(let i=1;i<r.length;i++){
  const [ax,ay]=r[i-1],[bx,by]=r[i];
  const dx=bx-ax,dy=by-ay,len=Math.hypot(dx,dy);
  if(len>0&&Math.abs((x-ax)*dy-(y-ay)*dx)/len<1e-9&&x>=Math.min(ax,bx)-1e-9&&x<=Math.max(ax,bx)+1e-9&&y>=Math.min(ay,by)-1e-9&&y<=Math.max(ay,by)+1e-9)return 'edge';
  if((ay>y)!==(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)inside=!inside;
 }
 return inside?'inside':'outside';
}
function polygonHit(rings:Position[][],x:number,y:number){
 const hits=rings.map(r=>ringHit(r,x,y));
 return hits.includes('edge')?'edge':hits[0]==='inside'&&!hits.slice(1).includes('inside')?'inside':'outside';
}
export function selectModeledCatchment(data:Catchments,point:{lng:number;lat:number}){
 if(!Number.isFinite(point.lng)||!Number.isFinite(point.lat))return {state:'uncovered'} as const;
 const matched:Catchment[]=[];let edge=false;
 for(const f of data.features){
  const polygons=f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates;
  const hits=polygons.map(r=>polygonHit(r,point.lng,point.lat));edge ||= hits.includes('edge');
  if(hits.includes('inside'))matched.push(f);
 }
 return edge||matched.length>1?{state:'ambiguous'} as const:matched.length===1?{state:'selected',feature:matched[0]} as const:{state:'uncovered'} as const;
}
