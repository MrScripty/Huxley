/** Huxley procedural visual assets only, no claim of observed species or crown dimensions.
 * Positions in local east/south/up metres. Flat triangular facets are deliberately small,
 * asymmetrical and layered, rather than uniform polygon columns. */
export type Vec=[number,number,number];
export type TreeShape='broadleaf'|'mangrove';
export type TreeInstance={x:number;y:number;z:number;height:number;radius:number;scale:number;seed:number;shape:TreeShape;modeledHeight?:boolean;modeledPlacement?:boolean};
type FaceWriter=(a:Vec,b:Vec,c:Vec,color:Vec)=>void;
const TAU=Math.PI*2;
function rng(seed:number){let s=seed|0;return ()=>{s=(Math.imul(s,1664525)+1013904223)|0;return (s>>>0)/4294967296;};}
function vector(a:Vec,b:Vec):Vec{return [b[0]-a[0],b[1]-a[1],b[2]-a[2]];}
function normal(a:Vec,b:Vec,c:Vec):Vec{const u=vector(a,b),v=vector(a,c),n:Vec=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];const m=Math.hypot(...n)||1;return [n[0]/m,n[1]/m,n[2]/m];}
function mixColor(c:Vec,k:number):Vec{return c.map(v=>Math.min(1,v*k)) as Vec;}
/** Bevelled, nonuniform trunk/branch cylinder along arbitrary axis. */
function limb(write:FaceWriter,a:Vec,b:Vec,r1:number,r2:number,c:Vec){
 const d=vector(a,b),m=Math.hypot(...d)||1;const n:Vec=d.map(x=>x/m) as Vec;
 const t:Vec=Math.abs(n[2])>.95?[1,0,0]:[-n[1]/Math.hypot(n[0],n[1]),n[0]/Math.hypot(n[0],n[1]),0];
 const v:Vec=[n[1]*t[2]-n[2]*t[1],n[2]*t[0]-n[0]*t[2],n[0]*t[1]-n[1]*t[0]];
 const point=(p:Vec,r:number,i:number):Vec=>p.map((x,j)=>x+r*(t[j]*Math.cos(TAU*i/5)+v[j]*Math.sin(TAU*i/5))) as Vec;
 for(let i=0;i<5;i++){let p=point(a,r1,i),q=point(a,r1,i+1),r=point(b,r2,i+1),s=point(b,r2,i);const col=mixColor(c,.88+.24*(i%3)/2);write(p,q,r,col);write(p,r,s,col);}
}
/** Lobed crown with irregular ring radii and facet-level foliage colour. */
function crown(write:FaceWriter,p:Vec,rx:number,ry:number,rz:number,random:()=>number,color:Vec,detail:boolean){
 const n=detail?9:6,rotation=random()*TAU;
 const bottom:Vec=[p[0],p[1],p[2]-rz],top:Vec=[p[0],p[1],p[2]+rz];
 const ring=(z:number,rad:number,offset:number)=>Array.from({length:n},(_,i):Vec=>{const a=rotation+TAU*i/n+offset,scale=rad*(.85+.3*random());return [p[0]+rx*Math.cos(a)*scale,p[1]+ry*Math.sin(a)*scale,p[2]+rz*(z+(random()-.5)*.17)];});
 const lower=ring(-.34,.9,0),upper=ring(.32,.83,.13);
 for(let i=0;i<n;i++){const j=(i+1)%n,shade=()=>mixColor(color,.76+.44*random());write(bottom,lower[j],lower[i],shade());write(lower[i],lower[j],upper[j],shade());write(lower[i],upper[j],upper[i],shade());write(upper[i],upper[j],top,shade());}
}
export const MAX_TREE_MESH_VERTICES=420000;
export function treeMesh(instances:readonly TreeInstance[],detailed:boolean,maxVertices=MAX_TREE_MESH_VERTICES):{vertices:Float32Array;count:number}{
 const vertexCount=(t:TreeInstance)=>detailed?(t.shape==='mangrove'?642:690):174;
 const limit=Math.min(MAX_TREE_MESH_VERTICES,maxVertices),capacity=Math.min(limit,instances.reduce((n,t)=>n+vertexCount(t),0));
 const out=new Float32Array(capacity*9);let cursor=0,count=0;
 for(const tree of instances){
  const random=rng(tree.seed),h=tree.height,r=tree.radius,s=tree.scale;
  if(!(h>0&&r>0&&s>0)||![tree.x,tree.y,tree.z,h,r,s].every(Number.isFinite))continue;
  if(cursor/9+vertexCount(tree)>limit)break;
  const write:FaceWriter=(a,b,c,col)=>{const n=normal(a,b,c);for(const p of [a,b,c]){out[cursor++]=tree.x+p[0]*s;out[cursor++]=tree.y+p[1]*s;out[cursor++]=tree.z+p[2]*s;out[cursor++]=n[0];out[cursor++]=n[1];out[cursor++]=n[2];out[cursor++]=col[0];out[cursor++]=col[1];out[cursor++]=col[2];}};
  const mangrove=tree.shape==='mangrove',base:Vec=mangrove?[.20,.36,.13]:[.19,.37,.13],bark:Vec=mangrove?[.31,.25,.17]:[.29,.23,.15];
  const foliage=mixColor(base,.78+.5*random()),lean:Vec=[(random()-.5)*r*.27,(random()-.5)*r*.27,h*.74];
  limb(write,[0,0,-.20],lean,Math.max(.11,r*.12),Math.max(.06,r*.045),bark);
  if(mangrove&&detailed){for(let i=0;i<3;i++){const a=TAU*(i+random())/3;limb(write,[Math.cos(a)*r*.47,Math.sin(a)*r*.47,-.20],[lean[0]*.17,lean[1]*.17,h*.23],.06,.11,bark);}}
  if(detailed){
   const count=mangrove?3:4;
   for(let i=0;i<count;i++){
    const a=TAU*(i+random()*.5)/count,extent=.40+.2*random();
    const p:Vec=[lean[0]+Math.cos(a)*r*extent,lean[1]+Math.sin(a)*r*extent,h*(.66+.12*random())];
    limb(write,[lean[0]*.7,lean[1]*.7,h*.5],p,.10,.045,bark);
    crown(write,p,r*.64,r*(.48+.18*random()),h*(.15+.045*random()),random,mixColor(foliage,.89+.21*random()),true);
   }
   crown(write,[lean[0],lean[1],h*.83],r*.61,r*.65,h*.17,random,mixColor(foliage,1.07),true);
  }else{
   crown(write,[lean[0],lean[1],h*.72],r,r*.93,h*.25,random,foliage,false);
   crown(write,[lean[0]*.58,lean[1]*.58,h*.88],r*.59,r*.65,h*.12,random,mixColor(foliage,1.1),false);
  }
  count++;
 }
 return {vertices:out.subarray(0,cursor),count};
}
