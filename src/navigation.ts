import {LngLat,type Map as GLMap} from 'maplibre-gl';
import {constrainRoad,destination,type Point} from './geo';
import {mapGroundStep} from './wayfinding';
import {anchorRoad,advanceRoad,loadedRoadGraph,type RoadState} from './road-network';
import {resolveMovement,type MovementIntent} from './movement-input';
import {altitudeKey,changeFlightAltitude,planFlightCamera,flightDefaults} from './flight-camera';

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
 private flyAgl:number=flightDefaults.defaultAglM;
  private driveAnchored=false;
 private roadState:RoadState|null=null;
 private graph:ReturnType<typeof loadedRoadGraph>=null;

  constructor(private map:GLMap,private status:(s:string)=>void,private sample:(p:Point)=>number|null){}
  reset(mode:TravelMode):void {
    this.mode=mode;this.position=null;this.driveAnchored=false;this.roadState=null;
    if(mode==='overview')this.map.easeTo({zoom:8,pitch:40,duration:450});
    else this.map.easeTo({zoom:mode==='fly'?14:19,pitch:mode==='fly'?58:72,duration:450});
    this.status(mode==='overview'?'Free map overview.':mode==='drive'?'Choose a point near a mapped road. Drive anchors to loaded road geometry on first movement.':'Move across loaded DEM terrain. Movement pauses when elevation is unavailable.');
  }
  pauseAtMap():void {this.position=null;this.driveAnchored=false;this.roadState=null;}
  step(key:string,dt:number):void {this.stepIntent(resolveMovement(new Set([key])),dt,altitudeKey(new Set([key])));}
  stepIntent(intent:MovementIntent,dt:number,vertical=0):void {
    if(dt<=0||(!intent.moving&&!intent.turn&&!(this.mode==='fly'&&vertical)))return;
    const map=this.map;
    if(this.mode==='overview'){
      const bearing=map.getBearing()+intent.turn*70*dt;
      if(intent.moving){
       const p=destination(map.getCenter(),bearing+intent.offsetDegrees,speeds.overview*Math.pow(2,8-map.getZoom())*dt);
       map.jumpTo({center:[p.lng,p.lat],bearing});
      }else map.setBearing(bearing);
      return;
    }
    if(!this.position){const center=map.getCenter();this.position={lng:center.lng,lat:center.lat};this.bearing=map.getBearing();}
    let p=this.position;let roadState=this.roadState;const previous=p;
    if(this.mode==='drive'){
      this.graph=loadedRoadGraph(map);
      if(!this.graph){this.status('Mapped road topology not loaded.');return;}
      if(!this.driveAnchored){
        roadState=anchorRoad(this.graph,p,60);
        if(!roadState){this.status('No eligible mapped road within 60 m in loaded tiles. Choose a road in view, then try again.');return;}
        p=roadState.point;
      }
    }
    this.bearing+=intent.turn*70*dt;
    if(intent.moving) {
      const heading=this.bearing+intent.offsetDegrees;
      p=destination(p,heading,speeds[this.mode]*dt);
      if(this.mode==='drive'){
        const next=this.graph&&roadState?advanceRoad(this.graph,roadState,heading,speeds[this.mode]*dt):null;
        if(!next){this.status('Reached a road network edge or disconnected tile. Choose a new mapped road; access/road conditions are unverified.');return;}
        p=next.point;roadState=next;
      }
      if(this.mode==='walk'){const pass=mapGroundStep(map,previous,p);if(pass.status!=='clear'){this.status(pass.reason);return;}}
    }
    if(this.mode==='fly'){
      const desired=changeFlightAltitude(this.flyAgl,vertical,dt), plan=planFlightCamera(p,this.bearing,desired,this.sample);
      if(plan.status==='unknown'){this.status(plan.reason);return;}
      const opts=map.calculateCameraOptionsFromTo(new LngLat(p.lng,p.lat),plan.cameraAltM,new LngLat(plan.target.lng,plan.target.lat),plan.targetElevationM);
      map.jumpTo({...opts,pitch:Math.max(0,Math.min(85,opts.pitch??58))}); this.position=p;this.flyAgl=desired;
      this.status('Virtual flight · desired '+Math.round(desired)+' m above sampled DEM · actual '+Math.round(plan.actualAglM)+' m · R/F ascent/descent. No aviation or clearance claim.');
      return;
    }
    const ground=this.sample(p);
    if(ground===null||!Number.isFinite(ground)){this.status('Waiting for loaded terrain and vector tiles. Unknown elevation is not treated as zero.');return;}
    const agl=heights[this.mode],pitch=72;
    const ahead=destination(p,this.bearing,agl*Math.tan(pitch*Math.PI/180));
    const targetElevation=this.sample(ahead);
    if(targetElevation===null||!Number.isFinite(targetElevation)){this.status('Terrain ahead unavailable.');return;}
    const cameraAlt=Math.max(ground+agl,targetElevation+agl/2);
    const opts=map.calculateCameraOptionsFromTo(new LngLat(p.lng,p.lat),cameraAlt,new LngLat(ahead.lng,ahead.lat),targetElevation);
    map.jumpTo({...opts,pitch:Math.max(0,Math.min(85,opts.pitch??pitch))});
    this.position=p;if(this.mode==='drive'){this.roadState=roadState;this.driveAnchored=true;}
    this.status(`${this.mode==='drive'?'Mapped road':'Ground'} travel · nominal ${agl} m above DEM · ${(speeds[this.mode]*3.6).toFixed(1)} km/h. Surface accuracy not independently validated.`);
  }
}
