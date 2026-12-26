import maplibregl,{type Map as GLMap} from 'maplibre-gl';
const {LngLat,MercatorCoordinate}=maplibregl;
import {destination,type Point} from './geo.ts';
export type Perspective='first'|'third';
export type ImmersiveMode='walk'|'drive'|'fly';
export type Pose={subject:Point;camera:Point;cameraM:number;groundM:number;target:Point;targetM:number;requestedPitch:number;perspective:Perspective;mode:ImmersiveMode};
export type ActualPose={camera:Point;cameraM:number;pitch:number};
export const cameraNotice='Virtual camera relative to sampled terrain (not survey, safe navigation, collision or vehicle dynamics). Map target and travel position are distinct.';
const finite=(v:number|null):v is number=>v!==null&&Number.isFinite(v);
const rad=Math.PI/180;
export function planImmersivePose(subject:Point,bearing:number,mode:ImmersiveMode,perspective:Perspective,pitch:number,agl:number,ground:(p:Point)=>number|null):Pose|null{
 if(![subject.lat,subject.lng,bearing,pitch,agl].every(Number.isFinite)||agl<=0)return null;
 const third=perspective==='third',distance=third?(mode==='fly'?Math.max(35,agl*.35):mode==='drive'?9:5):0;
 const camera=distance?destination(subject,bearing+180,distance):subject;
 const subjectGround=ground(subject),cameraGround=distance?ground(camera):subjectGround;
 if(!finite(subjectGround)||!finite(cameraGround))return null;
 const cameraM=third?Math.max(cameraGround+agl+(mode==='fly'?0:2.5),subjectGround+agl):cameraGround+agl;
 const requestedPitch=third?Math.min(82,Math.max(48,pitch-10)):Math.min(85,Math.max(48,pitch));
 // Fixed geometric look ray, not a ground target that silently changes camera altitude.
 const range=mode==='fly'?Math.max(40,agl*1.6):third?35:40;
 const target=destination(camera,bearing,range),targetM=cameraM-range/Math.tan(requestedPitch*rad);
 return {subject,camera,cameraM,groundM:cameraGround,target,targetM,requestedPitch,perspective,mode};
}
/** Reconstruct camera from public MapLibre's current map center, zoom, FOV and elevation.
 * MapLibre's Mercator renderer uses a 512-unit tile world and a vertical perspective FOV.
 * No private transform is read. Does not claim surveyed altitude. */
export function readActualPose(map:GLMap):ActualPose|null{
 const canvas=map.getCanvas(),center=map.getCenter(),pitch=map.getPitch(),bearing=map.getBearing(),zoom=map.getZoom(),fov=map.getVerticalFieldOfView(),elevation=map.getCenterElevation();
 if(![canvas.clientHeight,center.lng,center.lat,pitch,bearing,zoom,fov,elevation].every(Number.isFinite)||canvas.clientHeight<=0||fov<=0)return null;
 const c=MercatorCoordinate.fromLngLat(center,elevation),distance=(.5*canvas.clientHeight/Math.tan(fov*rad/2))/(512*Math.pow(2,zoom));
 const horizontal=distance*Math.sin(pitch*rad),camera=new MercatorCoordinate(c.x-horizontal*Math.sin(bearing*rad),c.y+horizontal*Math.cos(bearing*rad),c.z+distance*Math.cos(pitch*rad));
 const p=camera.toLngLat(),cameraM=camera.toAltitude();
 return {camera:{lng:p.lng,lat:p.lat},cameraM,pitch};
}
export function applyImmersivePose(map:GLMap,p:Pose):ActualPose|null{
 const options=map.calculateCameraOptionsFromTo(new LngLat(p.camera.lng,p.camera.lat),p.cameraM,new LngLat(p.target.lng,p.target.lat),p.targetM);
 // Never overwrite calculated pitch or zoom silently; that moves the reconstructed camera.
 if(options.zoom===undefined||options.pitch===undefined||!Number.isFinite(options.zoom)||!Number.isFinite(options.pitch)||options.zoom>map.getMaxZoom()||options.pitch>map.getMaxPitch())return null;
 map.jumpTo(options);return readActualPose(map);
}
