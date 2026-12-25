import type { Map as GLMap } from 'maplibre-gl';

export const poiCategories = ['Retail & shops','Food & drink','Accommodation','Business & services','Education','Health'] as const;
export type PoiCategory = typeof poiCategories[number];
export type PoiFeature = { id?: string|number; source?: string; sourceLayer?: string; geometry?: unknown; properties?: Record<string, unknown>|null };
export type PoiRecord = { key: string; category: PoiCategory; name: string|null; kind: string; coordinate: [number,number] };
export type PoiBounds = { west:number; south:number; east:number; north:number };
export type PoiSummary = { records: PoiRecord[]; counts: Record<PoiCategory,number>; bounds:PoiBounds; zoom:number; complete:false };
const allowed:Record<PoiCategory, readonly string[]> = {
  'Retail & shops':['shop','grocery','supermarket','convenience','clothing_store','bakery','marketplace','mall','department_store','hardware','books','butcher','greengrocer','furniture','florist','kiosk','general','electronics','bicycle','gift'],
  'Food & drink':['restaurant','fast_food','cafe','ice_cream','food_court','bar','pub','biergarten'],
  'Accommodation':['lodging','hotel','motel','guest_house','hostel','resort','camp_site','campsite'],
  'Business & services':['office','bank','atm','post','post_office','laundry','hairdresser','car_repair','bureau_de_change','travel_agency','insurance','accountant'],
  'Education':['school','kindergarten','college','university','library'],
  'Health':['hospital','clinic','pharmacy','doctors','dentist','healthcare']
};
// Explicitly allow known commercial and civic categories instead of including
// unsupported facilities, residences, restricted areas or private information.
export function classifyPoi(props:Record<string,unknown>):PoiCategory|null {
  const cls=typeof props.class==='string'?props.class.toLowerCase():'';
  const sub=typeof props.subclass==='string'?props.subclass.toLowerCase():'';
  // Prevent sensitive or restricted subtypes hidden by an umbrella category.
  if (['military','police','fire_station','prison','shelter','social_facility','security','private','intelligence','embassy','diplomatic','government','power','water_works','water_tower'].some(s=>cls===s || sub===s)) return null;
  for(const category of poiCategories) if(allowed[category].includes(sub))return category;
  // Only use class fallback if subclass is absent or class is shop/food/lodging.
  // Unknown office, education or healthcare subtypes must not be silently admitted.
  if(sub && sub!==cls && !['shop','grocery','fast_food','cafe','lodging'].includes(cls))return null;
  for(const category of poiCategories) if(allowed[category].includes(cls))return category;
  return null;
}
function point(geometry:unknown):[number,number]|null {
  if(typeof geometry!=='object'||geometry===null)return null;
  const g=geometry as {type?:unknown;coordinates?:unknown};
  if(g.type!=='Point'||!Array.isArray(g.coordinates)||g.coordinates.length<2)return null;
  const [lng,lat]=g.coordinates;
  return typeof lng==='number'&&Number.isFinite(lng)&&typeof lat==='number'&&Number.isFinite(lat)&&lat>=-90&&lat<=90?[((lng+180)%360+360)%360-180,lat]:null;
}
function inside([lng,lat]:[number,number],b:PoiBounds):boolean{
  if(lat<b.south||lat>b.north)return false;
  if(b.east-b.west>=360)return true;
  // World-copy-safe longitude containment.
  const west=((b.west+180)%360+360)%360-180;
  const east=((b.east+180)%360+360)%360-180;
  return west<=east?lng>=west&&lng<=east:lng>=west||lng<=east;
}
function label(props:Record<string,unknown>):string|null {
 const name=props.name??props.name_en??props['name:en'];
 if(typeof name!=='string')return null;
 const s=name.trim().replace(/[\x00-\x1f\x7f]/g,'').slice(0,120);
 return s||null;
}
/** Counts unique loaded point candidates, never businesses or complete inventories. */
export function summarizePois(features:readonly PoiFeature[],bounds:PoiBounds,zoom:number,visible:(c:[number,number])=>boolean=()=>true):PoiSummary {
 const counts=Object.fromEntries(poiCategories.map(c=>[c,0])) as Record<PoiCategory,number>;
 const records:PoiRecord[]=[], seen=new Set<string>();
 for(const f of features){
  if(f.sourceLayer!=='poi'||!f.properties)continue;
  const coord=point(f.geometry);
  const category=classifyPoi(f.properties);
  if(!coord||!category||!inside(coord,bounds)||!visible(coord))continue;
  const name=label(f.properties);
  const kind=String(f.properties.subclass??f.properties.class??'').toLowerCase().slice(0,80);
  // Tile copies may have inconsistent/missing feature IDs. Normalize point
  // coordinates to ~1m and include kind/name; never combine separate locations.
  const key=JSON.stringify([category,name?.toLocaleLowerCase()??null,kind,coord.map(n=>Math.round(n*1e5))]);
  if(seen.has(key))continue;
  seen.add(key);records.push({key,category,name,kind,coordinate:coord});counts[category]++;
 }
 return {counts,records,bounds,zoom,complete:false};
}
/** Adds a self-contained, static-page explorer using existing vector tiles only. */
export function mountPoiExplorer(map:GLMap, container:HTMLElement):()=>void {
 const section=document.createElement('section'), h=document.createElement('h2');
 h.textContent='Mapped local places';section.append(h);
 const info=document.createElement('p');info.className='muted';
 info.textContent='Current viewport sample of loaded OpenStreetMap point data. Not a business census. Zoom in and wait for tiles; missing markers may exist in the real world.';
 const filter=document.createElement('select');filter.setAttribute('aria-label','Filter mapped place category');
 for(const category of ['All categories',...poiCategories]){const option=document.createElement('option');option.value=category;option.textContent=category;filter.append(option);}
 const status=document.createElement('p');status.setAttribute('role','status');status.className='muted';
 const counts=document.createElement('div'), list=document.createElement('ul');list.setAttribute('aria-label','Sampled public place names');
 const attribution=document.createElement('a');attribution.href='https://www.openstreetmap.org/copyright';attribution.target='_blank';attribution.rel='noopener noreferrer';attribution.textContent='OpenStreetMap contributors (ODbL)';
 const refresh=document.createElement('button');refresh.textContent='Refresh viewport sample';refresh.type='button';
 section.append(info,filter,refresh,status,counts,list,attribution);container.append(section);
 let last:PoiSummary|null=null;
 function render(){
  counts.replaceChildren();list.replaceChildren();
  if(!last)return;
  for(const category of poiCategories){const row=document.createElement('div');row.textContent=category+': '+last.counts[category].toLocaleString()+' mapped points';counts.append(row);}
  const chosen=filter.value;
  const named=last.records.filter(r=>r.name&&(chosen==='All categories'||chosen===r.category)).sort((a,b)=>a.name!.localeCompare(b.name!));
  for(const r of named.slice(0,20)){
   const li=document.createElement('li');li.textContent=r.name+' · '+r.category;list.append(li);
  }
  if(named.length>20){const li=document.createElement('li');li.textContent='Showing 20 of '+named.length+' named sampled points.';list.append(li);}
 }
 function sample(){
  last=null;render();
  const zoom=map.getZoom(), b=map.getBounds();
  if(zoom<12){status.textContent='Zoom to level 12 or closer to sample local mapped places.';return;}
  if(!map.isStyleLoaded()||!map.areTilesLoaded()){status.textContent='Map tiles loading; sample unavailable. Wait and refresh.';return;}
  try{
   const sourceIds=[...new Set((map.getStyle().layers??[]).flatMap(layer=>'source-layer' in layer&&layer['source-layer']==='poi'&&'source' in layer&&typeof layer.source==='string'?[layer.source]:[]))];
   if(!sourceIds.length){status.textContent='This map style has no compatible POI source.';return;}
   const features=sourceIds.flatMap(id=>map.querySourceFeatures(id,{sourceLayer:'poi'}).map(f=>({...f,sourceLayer:'poi'})));
   const canvas=map.getCanvas();
   last=summarizePois(features,{west:b.getWest(),south:b.getSouth(),east:b.getEast(),north:b.getNorth()},zoom,c=>{const p=map.project(c);return p.x>=0&&p.y>=0&&p.x<=canvas.clientWidth&&p.y<=canvas.clientHeight;});
   const box=last.bounds;status.textContent='Partial sample · zoom '+zoom.toFixed(1)+' · viewport envelope '+box.south.toFixed(3)+'° to '+box.north.toFixed(3)+'° N, '+box.west.toFixed(3)+'° to '+box.east.toFixed(3)+'° E. '+last.records.length+' matched mapped point(s); zero does not mean no real places.';
   render();
  }catch{status.textContent='POI sample unavailable from the current map source.';}
 }
 const invalidate=()=>{last=null;render();status.textContent='View moving; refresh after tiles settle.';};
 map.on('movestart',invalidate);map.on('idle',sample);refresh.addEventListener('click',sample);filter.addEventListener('change',render);
 sample();
 return ()=>{map.off('movestart',invalidate);map.off('idle',sample);section.remove();};
}
