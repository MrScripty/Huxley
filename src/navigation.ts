import {LngLat,type Map as GLMap} from 'maplibre-gl';
import {constrainRoad,destination,type Point} from './geo';
import {mapGroundStep} from './wayfinding';
import {anchorRoad,advanceRoad,loadedRoadGraph,type RoadState} from './road-network';

type TravelMode='overview'|'walk'|'drive'|'fly';
const speeds:Record<TravelMode,number>={overview:1400,walk:1.8,drive:18,fly:100};
const heights:Record<Exclude<TravelMode,'overview'>,number>={walk:1.7,drive:2.4,fly:200};
const motorRoads=new Set(['motorway','trunk','primary','secondary','tertiary','minor','service','track']);
/** Uses only currently loaded mapped road lines; never implies a routable network. */
export function findRoad(map:GLMap,point:Point,limit:number):Point|null {
  if(!map.getSource('openmaptiles'))return null;
  let features;
  try {features=map.querySourceFeatures('openmaptiles',{sourceLayer:'transportation'});}catch{return null;}
  const lines:number[][][]=[];
  for(const f of features){
    if(!motorRoads.has(String(f.properties?.class))||f.properties?.access==='private')continue;
    const g=f.geometry;
    if(g.type==='LineString')lines.push(g.coordinates);
    if(g.type==='MultiLineString')lines.push(...g.coordinates);
  }
  return constrainRoad(point,lines,limit);
}
export class Navigation {
  mode:TravelMode='overview';
  private position:Point|null=null;
  private bearing=0;
  private driveAnchored=false;
 private roadState:RoadState|null=null;
 private graph:ReturnType<typeof loadedRoadGraph>=null;
 private graphT=0;
  constructor(private map:GLMap,private status:(s:string)=>void,private sample:(p:Point)=>number|null){}
  reset(mode:TravelMode):void {
    this.mode=mode;this.position=null;this.driveAnchored=false;this.roadState=null;
    if(mode==='overview')this.map.easeTo({zoom:8,pitch:40,duration:450});
    else this.map.easeTo({zoom:mode==='fly'?14:19,pitch:mode==='fly'?58:72,duration:450});
    this.status(mode==='overview'?'Free map overview.':mode==='drive'?'Choose a point near a mapped road. Drive anchors to loaded road geometry on first movement.':'Move across loaded DEM terrain. Movement pauses when elevation is unavailable.');
  }
  pauseAtMap():void {this.position=null;this.driveAnchored=false;this.roadState=null;}
  step(key:string,dt:number):void {
    if(dt<=0)return;
    const map=this.map;
    if(this.mode==='overview'){
      if(key==='q'||key==='e'){map.setBearing(map.getBearing()+(key==='q'?-1:1)*70*dt);return;}
      const offsets:Record<string,number>={w:0,a:-90,s:180,d:90};
      if(!(key in offsets))return;
      const p=destination(map.getCenter(),map.getBearing()+offsets[key],speeds.overview*Math.pow(2,8-map.getZoom())*dt);
      map.setCenter([p.lng,p.lat]);return;
    }
    if(!this.position){const center=map.getCenter();this.position={lng:center.lng,lat:center.lat};this.bearing=map.getBearing();}
    let p=this.position;let roadState=this.roadState;const previous=p;
    if(this.mode==='drive'){
      if(Date.now()-this.graphT>100){this.graph=loadedRoadGraph(map);this.graphT=Date.now();}
      if(!this.graph){this.status('Mapped road topology not loaded.');return;}
      if(!this.driveAnchored){
        roadState=anchorRoad(this.graph,p,60);
        if(!roadState){this.status('No eligible mapped road within 60 m in loaded tiles. Choose a road in view, then try again.');return;}
        p=roadState.point;
      }
    }
    if(key==='q'||key==='e')this.bearing+=(key==='q'?-1:1)*70*dt;
    else {
      const offsets:Record<string,number>={w:0,a:-90,s:180,d:90};
      if(!(key in offsets))return;
      p=destination(p,this.bearing+offsets[key],speeds[this.mode]*dt);
      if(this.mode==='drive'){
        const next=this.graph&&roadState?advanceRoad(this.graph,roadState,this.bearing+offsets[key],speeds[this.mode]*dt):null;
        if(!next){this.status('Reached a road network edge or disconnected tile. Choose a new mapped road; access/road conditions are unverified.');return;}
        p=next.point;roadState=next;
      }
      if(this.mode==='walk'){const pass=mapGroundStep(map,previous,p);if(pass.status!=='clear'){this.status(pass.reason);return;}}
    }
    const ground=this.sample(p);
    if(ground===null||!Number.isFinite(ground)){this.status('Waiting for loaded terrain and vector tiles. Unknown elevation is not treated as zero.');return;}
    const agl=heights[this.mode],pitch=this.mode==='fly'?58:72;
    const ahead=destination(p,this.bearing,agl*Math.tan(pitch*Math.PI/180));
    const targetElevation=this.sample(ahead);
    if(targetElevation===null||!Number.isFinite(targetElevation)){this.status('Terrain ahead unavailable.');return;}
    const cameraAlt=Math.max(ground+agl,targetElevation+agl/2);
    const opts=map.calculateCameraOptionsFromTo(new LngLat(p.lng,p.lat),cameraAlt,new LngLat(ahead.lng,ahead.lat),targetElevation);
    map.jumpTo({...opts,pitch:Math.max(0,Math.min(85,opts.pitch??pitch))});
    this.position=p;if(this.mode==='drive'){this.roadState=roadState;this.driveAnchored=true;}
    this.status(`${this.mode==='drive'?'Mapped road':this.mode==='walk'?'Ground':'Air'} travel · nominal ${agl} m above DEM · ${(speeds[this.mode]*3.6).toFixed(1)} km/h. Surface accuracy not independently validated.`);
  }
}
