import {type Map as GLMap} from 'maplibre-gl';
import {constrainRoad,destination,nearestSegmentPoint,type Point} from './geo';
import {mapGroundStep} from './wayfinding';
import {mapWalkSpawn} from './walk-spawn';
import {anchorRoad,advanceRoad,loadedRoadGraph,type RoadState} from './road-network';
import {resolveMovement,type MovementIntent} from './movement-input';
import {altitudeKey,changeFlightAltitude,planFlightCamera,flightDefaults} from './flight-camera';
import {planImmersivePose,applyImmersivePose,type Perspective,type Pose,type ActualPose} from './immersive-camera';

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
  private walkAnchored=false;
  private walkStartNote='';
  private driveStartNote='';
  private walkRetryDeadline=0;
 private roadState:RoadState|null=null;
 private graph:ReturnType<typeof loadedRoadGraph>=null;
 private perspective:Perspective='first';
 private pitch=82;
 private retryAt=0;
 private poseDirty=true;

  constructor(private map:GLMap,private status:(s:string)=>void,private sample:(p:Point)=>number|null,private report:(pose:Pose|null,actual:ActualPose|null)=>void=()=>{}){}
  invalidatePose(){this.poseDirty=true;this.retryAt=0;this.report(null,null);}
  setPerspective(value:Perspective){this.perspective=value;this.invalidatePose();}
  setPitch(value:number){if(!Number.isFinite(value))return;this.pitch=Math.max(48,Math.min(85,value));this.invalidatePose();}
  reset(mode:TravelMode):void {
    const previous=this.mode==='overview'?null:this.position;
    this.mode=mode;this.position=null;this.driveAnchored=false;this.walkAnchored=false;this.walkStartNote='';this.driveStartNote='';this.walkRetryDeadline=0;this.roadState=null;this.poseDirty=true;this.retryAt=0;this.report(null,null);
    if(mode==='overview')this.map.easeTo({zoom:8,pitch:40,duration:450});
    else {this.position=previous??{lng:this.map.getCenter().lng,lat:this.map.getCenter().lat};this.bearing=this.map.getBearing();this.pitch=mode==='fly'?65:82;}
    this.status(mode==='overview'?'Free map overview.':mode==='drive'?'Choose a point near a mapped road and select Start drive here; loaded mapped road geometry is required.':mode==='walk'?'Finding an eligible mapped road near the virtual walking start. The location probe stays unchanged.':'Move across loaded DEM terrain. Movement pauses when elevation is unavailable.');
  }
  pauseAtMap():void {this.position=null;this.driveAnchored=false;this.walkAnchored=false;this.walkStartNote='';this.driveStartNote='';this.walkRetryDeadline=0;this.roadState=null;this.poseDirty=true;this.retryAt=0;this.report(null,null);}
  /** Explicit virtual reposition; probing never invokes this operation. The
   * loading view asks the actual source for local features before anchoring. */
  startAt(point:Point):void {
    if(this.mode==='overview'||![point.lng,point.lat].every(Number.isFinite)||Math.abs(point.lng)>180||Math.abs(point.lat)>85)return;
    this.pauseAtMap();this.graph=null;this.position={...point};
    this.map.jumpTo({center:[point.lng,point.lat],zoom:17,pitch:45,bearing:this.bearing});
    this.status(this.mode==='fly'?'Loading terrain at selected virtual flight start. Location probe unchanged.':`Loading mapped local geography at selected ${this.mode} start. Location probe unchanged.`);
  }
  step(key:string,dt:number):void {this.stepIntent(resolveMovement(new Set([key])),dt,altitudeKey(new Set([key])));}
  stepIntent(intent:MovementIntent,dt:number,vertical=0):void {
    const active=intent.moving||!!intent.turn||(this.mode==='fly'&&!!vertical);
    if(dt<=0||(!active&&this.mode==='overview')||(!active&&!this.poseDirty))return;
    if((!active||this.mode==='walk'&&!this.walkAnchored)&&performance.now()<this.retryAt)return;
    this.retryAt=performance.now()+250;
    const map=this.map;
    if(this.mode==='overview'){
      const bearing=map.getBearing()+intent.turn*70*dt;
      if(intent.moving){
       const p=destination(map.getCenter(),bearing+intent.offsetDegrees,speeds.overview*Math.pow(2,8-map.getZoom())*dt);
       map.jumpTo({center:[p.lng,p.lat],bearing});
      }else map.setBearing(bearing);
      return;
    }
    if(!map.getTerrain()){this.status('Enable 3D terrain for terrain-relative travel.');this.poseDirty=true;this.report(null,null);return;}
    if(!this.position){const center=map.getCenter();this.position={lng:center.lng,lat:center.lat};this.bearing=map.getBearing();}
    let p=this.position;let roadState=this.roadState;let nextFlyAgl=this.flyAgl;
    let startBearing=this.bearing,walkStartNote=this.walkStartNote,driveStartNote=this.driveStartNote;
    if(this.mode==='walk'&&!this.walkAnchored){
      if(!this.walkRetryDeadline)this.walkRetryDeadline=performance.now()+30000;
      if(performance.now()>this.walkRetryDeadline){
        if(!active){this.poseDirty=false;return;}
        this.walkRetryDeadline=performance.now()+30000;
      }
      if(map.getZoom()<16){map.jumpTo({center:[p.lng,p.lat],zoom:17,pitch:45});this.status('Loading detailed local geography for virtual walking.');this.poseDirty=true;return;}
      const result=mapWalkSpawn(map,p,startBearing);
      if(result.status!=='ready'){this.status(result.reason+' Select another point and use Start walk here if needed.');this.poseDirty=true;return;}
      p=result.spawn.point;startBearing=result.spawn.bearing;
      walkStartNote=`Virtual start ${result.spawn.distanceM.toFixed(0)} m from requested position on mapped road geometry; location probe unchanged. `;
    }
    if(this.mode==='drive'){
      if(!this.driveAnchored&&map.getZoom()<16){map.jumpTo({center:[p.lng,p.lat],zoom:17,pitch:55});this.status('Loading detailed local mapped roads for virtual driving.');this.poseDirty=true;return;}
      this.graph=loadedRoadGraph(map);
      if(!this.graph){this.status('Mapped road topology unavailable or loading; drive paused.');this.poseDirty=true;return;}
      if(!this.driveAnchored){
        roadState=anchorRoad(this.graph,p,60);
        if(!roadState){this.poseDirty=false;this.status('No eligible mapped road within 60 m in loaded tiles. Select a road in view and use Start drive here.');return;}
        driveStartNote=`Virtual start ${nearestSegmentPoint(p,roadState.point,roadState.point).distance.toFixed(0)} m from requested position on mapped road geometry; location probe unchanged. `;
        p=roadState.point;
      }
    }
    const previous=p;
    const bearing=startBearing+intent.turn*70*dt;
    let blockedReason='';
    if(intent.moving) {
      const heading=bearing+intent.offsetDegrees;
      p=destination(p,heading,speeds[this.mode]*dt);
      if(this.mode==='drive'){
        const next=this.graph&&roadState?advanceRoad(this.graph,roadState,heading,speeds[this.mode]*dt):null;
        if(!next){blockedReason='Reached a road network edge or disconnected tile; turn or select Start drive here on another mapped road. Access/road conditions are unverified.';p=previous;}
        else{p=next.point;roadState=next;}
      }
      if(this.mode==='walk'){const pass=mapGroundStep(map,previous,p);if(pass.status!=='clear'){blockedReason=pass.reason;p=previous;}}
    }
    // A blocked translation must not also discard independent rotation. Retain
    // the last qualified subject and road state; never advance through obstacles.
    if(blockedReason&&!intent.turn&&((this.mode==='drive'&&this.driveAnchored)||(this.mode==='walk'&&this.walkAnchored))){this.status(blockedReason);return;}
    let agl:number=heights[this.mode];
    if(this.mode==='fly'){
      const desired=changeFlightAltitude(this.flyAgl,vertical,dt),corridor=planFlightCamera(p,bearing,desired,this.sample);
      if(corridor.status==='unknown'){this.status(corridor.reason);this.poseDirty=true;return;}
      agl=corridor.actualAglM;nextFlyAgl=desired;
    }
    const pose=planImmersivePose(p,bearing,this.mode,this.perspective,this.pitch,agl,this.sample);
    if(!pose){this.status('Waiting for sampled terrain under virtual camera.');this.poseDirty=true;return;}
    const actual=applyImmersivePose(map,pose);
    if(!actual){this.status('Requested pose outside renderer limits; adjust look angle.');this.poseDirty=true;return;}
    this.position=p;this.bearing=bearing;this.poseDirty=false;this.flyAgl=nextFlyAgl;
    if(this.mode==='drive'){this.roadState=roadState;this.driveAnchored=true;this.driveStartNote=driveStartNote;}
    if(this.mode==='walk'){this.walkAnchored=true;this.walkStartNote=walkStartNote;}
    this.report(pose,actual);
    this.status(blockedReason||`${this.mode==='walk'?this.walkStartNote:this.mode==='drive'?this.driveStartNote:''}${this.mode==='drive'?'Mapped road':this.mode==='fly'?'Virtual flight':'Ground'} · ${this.perspective==='first'?'first person':'third person'} · ${(speeds[this.mode]*3.6).toFixed(1)} km/h movement rate. Approximate terrain, no safety guarantee.`);
  }
}
