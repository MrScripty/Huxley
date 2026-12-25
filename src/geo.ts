// Directions measured clockwise from geographic north, elevation degrees above horizon.
export type Point = {lng:number; lat:number};
const rad = Math.PI / 180, deg = 180 / Math.PI;
export function destination(point: Point, bearing: number, meters:number): Point {
  const a=meters/6371008.8, b=bearing*rad, lat=point.lat*rad, lng=point.lng*rad;
  const targetLat=Math.asin(Math.sin(lat)*Math.cos(a)+Math.cos(lat)*Math.sin(a)*Math.cos(b));
  const targetLng=lng+Math.atan2(Math.sin(b)*Math.sin(a)*Math.cos(lat), Math.cos(a)-Math.sin(lat)*Math.sin(targetLat));
  return {lat:targetLat*deg,lng:((targetLng*deg+540)%360)-180};
}
export function solarPosition(t: Date, point:Point) {
  // NOAA fractional year approximation; geometric sun, not apparent atmospheric refraction.
  const yearStart=Date.UTC(t.getUTCFullYear(),0,1);
  const d=(t.getTime()-yearStart)/86400000;
  const gamma=2*Math.PI/365*(d-0.5);
  const eq=229.18*(0.000075+0.001868*Math.cos(gamma)-0.032077*Math.sin(gamma)-0.014615*Math.cos(2*gamma)-0.040849*Math.sin(2*gamma));
  const dec=0.006918-0.399912*Math.cos(gamma)+0.070257*Math.sin(gamma)-0.006758*Math.cos(2*gamma)+0.000907*Math.sin(2*gamma)-0.002697*Math.cos(3*gamma)+0.00148*Math.sin(3*gamma);
  const mins=t.getUTCHours()*60+t.getUTCMinutes()+t.getUTCSeconds()/60;
  const ha=(((mins+eq+4*point.lng)%1440+1440)%1440/4-180)*rad;
  const lat=point.lat*rad;
  const elevation=Math.asin(Math.sin(lat)*Math.sin(dec)+Math.cos(lat)*Math.cos(dec)*Math.cos(ha))*deg;
  const azimuth=(Math.atan2(Math.sin(ha),Math.cos(ha)*Math.sin(lat)-Math.tan(dec)*Math.cos(lat))*deg+180+360)%360;
  return {elevation,azimuth};
}
export function screening(elevation:number|null,level:number) {
  if(elevation===null || !Number.isFinite(elevation)) return 'Elevation unavailable';
  return elevation<=level?'Below selected elevation — potential low-lying terrain':'Above selected elevation';
}

/** Local metric projection (adequate for distances under a few km in Palawan). */
export function nearestSegmentPoint(point:Point,a:Point,b:Point): {point:Point;distance:number}{
  const sx=111195*Math.cos(point.lat*rad),sy=111195;
  const ax=(a.lng-point.lng)*sx,ay=(a.lat-point.lat)*sy;
  const bx=(b.lng-point.lng)*sx,by=(b.lat-point.lat)*sy;
  const dx=bx-ax,dy=by-ay,dd=dx*dx+dy*dy;
  const t=dd>0?Math.max(0,Math.min(1,-(ax*dx+ay*dy)/dd)):0;
  const x=ax+t*dx,y=ay+t*dy;
  return {point:{lng:point.lng+x/sx,lat:point.lat+y/sy},distance:Math.hypot(x,y)};
}
export function constrainRoad(point:Point,lines:ReadonlyArray<ReadonlyArray<ReadonlyArray<number>>>,limitMeters:number):Point|null {
  let closest:ReturnType<typeof nearestSegmentPoint>|undefined;
  for(const line of lines)for(let i=1;i<line.length;i++){
    const [ax,ay]=line[i-1], [bx,by]=line[i];
    if(![ax,ay,bx,by].every(Number.isFinite))continue;
    const candidate=nearestSegmentPoint(point,{lng:ax,lat:ay},{lng:bx,lat:by});
    if(!closest||candidate.distance<closest.distance)closest=candidate;
  }
  return closest&&closest.distance<=limitMeters?closest.point:null;
}
