import type {CustomLayerInterface,Map as GLMap,CustomRenderMethodInput} from 'maplibre-gl';
import {solarVisualBrightness} from './solar-light.ts';
import {treeMesh,type TreeInstance} from './tree-mesh.ts';
const VERTEX='#version 300 es\nprecision highp float;\nin vec3 a_position; in vec3 a_normal; in vec3 a_color; uniform mat4 u_matrix; uniform vec3 u_sun; uniform float u_light; uniform vec3 u_tint; out vec3 v_color; void main(){gl_Position=u_matrix*vec4(a_position,1.); float light=(.45+.55*max(0.,dot(a_normal,u_sun)))*u_light; v_color=a_color*(.22+.78*light)*u_tint;}';
const FRAGMENT='#version 300 es\nprecision mediump float; in vec3 v_color; out vec4 color; void main(){color=vec4(v_color,1.);}';
type Origin=[number,number,number];
type GL=WebGL2RenderingContext;
type State={program:WebGLProgram;buffer:WebGLBuffer;vao:WebGLVertexArrayObject;matrix:WebGLUniformLocation;sun:WebGLUniformLocation;light:WebGLUniformLocation;tint:WebGLUniformLocation};
function shader(gl:GL,kind:number,source:string):WebGLShader{
 const s=gl.createShader(kind);if(!s)throw Error('Vegetation shader allocation failed');
 gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const why=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error('Vegetation shader: '+why);}return s;
}
function state(gl:GL):State{
 const p=gl.createProgram(),b=gl.createBuffer(),v=gl.createVertexArray();let vertex:WebGLShader|undefined,fragment:WebGLShader|undefined;
 const previousBuffer=gl.getParameter(gl.ARRAY_BUFFER_BINDING) as WebGLBuffer|null,previousVAO=gl.getParameter(gl.VERTEX_ARRAY_BINDING) as WebGLVertexArrayObject|null;
 try{if(!p||!b||!v)throw Error('Vegetation buffer allocation failed');
 vertex=shader(gl,gl.VERTEX_SHADER,VERTEX);fragment=shader(gl,gl.FRAGMENT_SHADER,FRAGMENT);
 gl.attachShader(p,vertex);gl.attachShader(p,fragment);gl.linkProgram(p);
 if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error('Vegetation link: '+gl.getProgramInfoLog(p));
 gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,b);
 ['a_position','a_normal','a_color'].forEach((name,i)=>{const loc=gl.getAttribLocation(p,name);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,3,gl.FLOAT,false,36,i*12);});
 gl.bindVertexArray(null);
 const uniform=(name:string)=>{const loc=gl.getUniformLocation(p,name);if(!loc)throw Error('Missing vegetation uniform '+name);return loc;};
 return {program:p,buffer:b,vao:v,matrix:uniform('u_matrix'),sun:uniform('u_sun'),light:uniform('u_light'),tint:uniform('u_tint')};
 }catch(err){if(v)gl.deleteVertexArray(v);if(b)gl.deleteBuffer(b);if(p)gl.deleteProgram(p);throw err;}finally{if(vertex)gl.deleteShader(vertex);if(fragment)gl.deleteShader(fragment);gl.bindVertexArray(previousVAO);gl.bindBuffer(gl.ARRAY_BUFFER,previousBuffer);}
}
/** Origin-relative packed geometry avoids float precision loss from global Mercator x/y. */
export function translateProjection(m:ArrayLike<number>,o:Origin):Float32Array{
 const result=Float32Array.from(m);for(let i=0;i<4;i++)result[12+i]=m[i]*o[0]+m[4+i]*o[1]+m[8+i]*o[2]+m[12+i];return result;
}
export class VegetationMeshLayer implements CustomLayerInterface{
 readonly type='custom';readonly renderingMode='3d';private map?:GLMap;private gpu?:State;private gl?:GL;private mesh=new Float32Array(0);private origin:Origin=[0,0,0];private dirty=true;private count=0;private available=false;
 readonly id:string;private status:(count:number,vertices:number)=>void;
 constructor(id:string,status:(count:number,vertices:number)=>void){this.id=id;this.status=status;}
 onAdd(map:GLMap,context:WebGLRenderingContext|GL){this.map=map;if(!('createVertexArray' in context))return;this.gl=context;try{this.gpu=state(context);this.available=true;this.dirty=true;}catch(err){console.warn('Illustrative vegetation unavailable',err);this.available=false;this.status(0,0);}}
 update(trees:readonly TreeInstance[],origin:Origin,detail:boolean,maxVertices:number=420000){const result=treeMesh(trees,detail,maxVertices);this.mesh=result.vertices as Float32Array<ArrayBuffer>;this.origin=origin;this.dirty=true;this.count=result.count;this.status(this.available?this.count:0,this.available?this.mesh.length/9:0);this.map?.triggerRepaint();}
 render(context:WebGLRenderingContext|GL,input:CustomRenderMethodInput){
  if(!this.gpu||!this.gl||context!==this.gl||input.shaderData.variantName.includes('globe'))return;
  const gl=this.gl,g=this.gpu;gl.bindVertexArray(g.vao);gl.bindBuffer(gl.ARRAY_BUFFER,g.buffer);
  if(this.dirty){gl.bufferData(gl.ARRAY_BUFFER,this.mesh,gl.STATIC_DRAW);this.dirty=false;}if(!this.mesh.length){gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null);return;}
  const l=this.map?.getLight(),position=Array.isArray(l?.position)&&l.position.length===3&&l.position.every(v=>typeof v==='number')?l.position as [number,number,number]:[1.5,180,45],az=position[1]*Math.PI/180,zen=position[2]*Math.PI/180,raw=l?.color;
  const tint=typeof raw==='string'&&/^#[0-9a-f]{6}$/i.test(raw)?[1,3,5].map(i=>parseInt(raw.slice(i,i+2),16)/255):[1,1,1];
  gl.useProgram(g.program);
  gl.uniformMatrix4fv(g.matrix,false,translateProjection(input.defaultProjectionData.mainMatrix,this.origin));
  gl.uniform3f(g.sun,Math.sin(zen)*Math.sin(az),-Math.sin(zen)*Math.cos(az),Math.cos(zen));
  gl.uniform1f(g.light,Math.min(1,Math.max(.1,l?solarVisualBrightness(90-position[2]):.8)));gl.uniform3f(g.tint,tint[0],tint[1],tint[2]);
  gl.drawArrays(gl.TRIANGLES,0,this.mesh.length/9);gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null);
 }
 onRemove(){if(this.gpu&&this.gl){this.gl.deleteVertexArray(this.gpu.vao);this.gl.deleteBuffer(this.gpu.buffer);this.gl.deleteProgram(this.gpu.program);}this.gpu=undefined;this.gl=undefined;this.map=undefined;this.available=false;this.mesh=new Float32Array(0);this.count=0;this.status(0,0);}
}
