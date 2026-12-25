export type ProfilePoint={lng:number;lat:number};
export type ProfileSample={point:ProfilePoint;distanceM:number;elevationM:number|null};
export type RouteProfile={samples:ProfileSample[];distanceM:number;spacingM:number;coverage:number;ascentM:number|null;descentM:number|null;maxSlopePercent:number|null;complete:boolean};
const R=6371008.8,rad=Math.PI/180,deg=180/Math.PI;
function valid(p:ProfilePoint){return Number.isFinite(p.lng)&&Number.isFinite(p.lat)&&Math.abs(p.lng)<=180&&Math.abs(p.lat)<=85;}
export function distanceM(a:ProfilePoint,b:ProfilePoint):number{
 if(!valid(a)||!valid(b))throw Error('Invalid geographic coordinates');
 const dlat=(b.lat-a.lat)*rad,dlon=(b.lng-a.lng)*rad;
 const t=Math.sin(dlat/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin(dlon/2)**2;
 return 2*R*Math.asin(Math.sqrt(Math.min(1,t)));
}
function interpolate(a:ProfilePoint,b:ProfilePoint,t:number):ProfilePoint{
 const vec=(p:ProfilePoint)=>[Math.cos(p.lat*rad)*Math.cos(p.lng*rad),Math.cos(p.lat*rad)*Math.sin(p.lng*rad),Math.sin(p.lat*rad)];
 const u=vec(a),v=vec(b),omega=distanceM(a,b)/R;if(omega<1e-9)return a;
 if(omega>Math.PI-1e-6)throw Error('Antipodal path is ambiguous');
 const x=Math.sin((1-t)*omega)/Math.sin(omega),y=Math.sin(t*omega)/Math.sin(omega),q=u.map((n,i)=>x*n+y*v[i]);
 return {lng:Math.atan2(q[1],q[0])*deg,lat:Math.atan2(q[2],Math.hypot(q[0],q[1]))*deg};
}
/** A user-supplied geographic polyline, not an automatically calculated road route. */
export function samplePath(path:readonly ProfilePoint[],sample:(point:ProfilePoint)=>number|null,nominalSpacingM=150,maxSamples=128):RouteProfile{
 if(path.length<2||path.length>1000||!Number.isFinite(nominalSpacingM)||nominalSpacingM<30||!Number.isInteger(maxSamples)||maxSamples<2||maxSamples>500)throw Error('Invalid profiling limits');
 const parts=path.slice(1).map((p,i)=>distanceM(path[i],p)),distance=parts.reduce((a,b)=>a+b,0);
 if(distance<1||distance>500000)throw Error('Choose a path from 1 m to 500 km');
 const count=Math.min(maxSamples,Math.max(2,Math.ceil(distance/nominalSpacingM)+1)),spacing=distance/(count-1);
 const samples:ProfileSample[]=[];
 let part=0,prior=0;
 for(let i=0;i<count;i++){
  const d=i===count-1?distance:i*spacing;
  while(part<parts.length-1&&prior+parts[part]<d){prior+=parts[part++];}
  const point=i===count-1?path[path.length-1]:interpolate(path[part],path[part+1],parts[part]>0?(d-prior)/parts[part]:0);
  const h=sample(point);samples.push({point,distanceM:d,elevationM:h!==null&&Number.isFinite(h)?h:null});
 }
 let climb=0, descent=0,slope=0;
 const complete=samples.every(s=>s.elevationM!==null);
 for(let i=1;i<samples.length&&complete;i++){
  const delta=samples[i].elevationM!-samples[i-1].elevationM!;climb+=Math.max(0,delta);descent+=Math.max(0,-delta);slope=Math.max(slope,Math.abs(delta)/(samples[i].distanceM-samples[i-1].distanceM)*100);
 }
 return {samples,distanceM:distance,spacingM:spacing,coverage:samples.filter(s=>s.elevationM!==null).length/samples.length,ascentM:complete?climb:null,descentM:complete?descent:null,maxSlopePercent:complete?slope:null,complete};
}
export function assumedTravelMinutes(distance:number,speedKph:number){
 if(!Number.isFinite(distance)||distance<0||!Number.isFinite(speedKph)||speedKph<=0||speedKph>300)throw Error('Invalid travel assumptions');
 return distance/1000/speedKph*60;
}
export const profileNotice='Geodesic line or manually collected path; not routing, access, or safe travel guidance. DEM samples approximate terrain and may omit steep, narrow features or include trees/buildings. Time is distance divided by the selected constant speed, not a forecast. Unknown samples are never interpolated across gaps.';
export function renderProfile(container:HTMLElement,profile:RouteProfile,speedKph:number,doc=container.ownerDocument){
 container.replaceChildren();
 const info=doc.createElement('p');info.textContent=(profile.distanceM/1000).toFixed(2)+' km · '+assumedTravelMinutes(profile.distanceM,speedKph).toFixed(1)+' min at assumed '+speedKph+' km/h · '+Math.round(profile.coverage*100)+'% DEM coverage · '+Math.round(profile.spacingM)+' m sample spacing';container.append(info);
 const metrics=doc.createElement('p');metrics.textContent=profile.complete?'Approximate ascent '+Math.round(profile.ascentM!)+' m / descent '+Math.round(profile.descentM!)+' m · sampled maximum grade '+profile.maxSlopePercent!.toFixed(1)+'%':'Ascent, descent and grade unavailable until every sample is known.';container.append(metrics);
 const elevations=profile.samples.flatMap(s=>s.elevationM===null?[]:[s.elevationM]);
 if(elevations.length){const NS='http://www.w3.org/2000/svg',svg=doc.createElementNS(NS,'svg');svg.setAttribute('viewBox','0 0 300 100');svg.setAttribute('role','img');svg.setAttribute('aria-label','Elevation profile with gaps for unavailable terrain, range '+Math.min(...elevations)+' to '+Math.max(...elevations)+' metres');svg.style.width='100%';
 const low=Math.min(...elevations),span=Math.max(1,Math.max(...elevations)-low);
 let d='',started=false;
 for(const s of profile.samples){if(s.elevationM===null){started=false;continue;}const x=5+s.distanceM/profile.distanceM*290,y=95-(s.elevationM-low)/span*90;d+=(started?'L':'M')+x+' '+y+' ';started=true;}
 const line=doc.createElementNS(NS,'path');line.setAttribute('d',d);line.setAttribute('fill','none');line.setAttribute('stroke','currentColor');line.setAttribute('stroke-width','2');svg.append(line);container.append(svg);}
 const note=doc.createElement('p');note.textContent=profileNotice;container.append(note);
}
