export const GEOLOGY_LAYER='https://services.arcgis.com/v01gqwM5QqNysAAi/arcgis/rest/services/Asia_Pacific_Geology/FeatureServer/3';
export const GEOLOGY_CREDIT='Map services and data are available from the Maps Showing Geology, Oil and Gas Fields, and Geologic Provinces of the Asia Pacific Region dataset provided by the U.S. Geological Survey via https://doi.org/10.3133/ofr97470F.';
export const GEOLOGY_TERMS='https://www.arcgis.com/home/item.html?id=43fc8b641f2b451f9f3c6a30d767cf34';
const age:Record<string,string>={CzMz:'Cenozoic/Mesozoic',Cz:'Cenozoic',Q:'Quaternary',T:'Tertiary',N:'Neogene',Pg:'Paleogene',TK:'Tertiary/Cretaceous',MzPz:'Mesozoic/Paleozoic',Mz:'Mesozoic',K:'Cretaceous',KJ:'Cretaceous/Jurassic',J:'Jurassic',JTr:'Jurassic/Triassic',Tr:'Triassic',TrP:'Triassic/Permian',PzpCm:'Paleozoic/Precambrian',Pz:'Paleozoic',Pzu:'Upper Paleozoic',P:'Permian',PC:'Permian/Carboniferous',C:'Carboniferous',CD:'Carboniferous/Devonian',D:'Devonian',DS:'Devonian/Silurian',Pzl:'Lower Paleozoic',S:'Silurian',SO:'Silurian/Ordovician',O:'Ordovician',OCm:'Ordovician/Cambrian',Cm:'Cambrian',pCm:'Precambrian',Pt:'Proterozoic',A:'Archean',und:'Undetermined age',H2O:'Water (not geological classification)',oth:'Geology not shown'};
export function geologyLabel(code:string){return age[code]??'Unrecognized source code: '+code;}
export interface GeologyUnit{generalAgeCode:string;originalMapCode:string;rockCode:string;description:string}
export function parseGeologyPoint(raw:unknown):GeologyUnit[]{
 if(!raw||typeof raw!=='object'||!('type'in raw)||raw.type!=='FeatureCollection'||!('features'in raw)||!Array.isArray(raw.features))throw new Error('Invalid USGS response');
 return raw.features.map((f:unknown)=>{
   if(!f||typeof f!=='object'||!('properties'in f)||!f.properties||typeof f.properties!=='object')throw new Error('Missing geological unit');
   const p=f.properties as Record<string,unknown>;
   if(typeof p.GEN_GLG!=='string'||typeof p.GLG!=='string'||typeof p.TYPE!=='string')throw Error('Unrecognized geology fields');
   return {generalAgeCode:p.GEN_GLG,originalMapCode:p.GLG.trim(),rockCode:p.TYPE.trim(),description:geologyLabel(p.GEN_GLG)};
 });
}
export function geologyQueryUrl(point:{lng:number;lat:number}){
 if(!Number.isFinite(point.lng)||!Number.isFinite(point.lat)||point.lng<116.5||point.lng>121||point.lat<7.5||point.lat>12.8)throw new Error('Select a point in the Palawan region');
 const url=new URL(GEOLOGY_LAYER+'/query');
 url.search=new URLSearchParams({f:'geojson',geometry:`${point.lng},${point.lat}`,geometryType:'esriGeometryPoint',inSR:'4326',outSR:'4326',spatialRel:'esriSpatialRelIntersects',outFields:'TYPE,GLG,GEN_GLG',returnGeometry:'false',where:'1=1'}).toString();
 return url;
}
export async function loadGeology(point:{lng:number;lat:number},signal:AbortSignal){
 const response=await fetch(geologyQueryUrl(point),{signal});if(!response.ok)throw new Error('USGS service HTTP '+response.status);
 return {units:parseGeologyPoint(await response.json()),point,retrievedAt:new Date().toISOString()};
}
type GeoPoint={lng:number;lat:number};
type GeologyResult=Awaited<ReturnType<typeof loadGeology>>;
/** Cancellable point-bound request ownership; outdated completion cannot change the panel. */
export function geologyProbe(getPoint:()=>GeoPoint,write:(text:string)=>void,loader=loadGeology){
 let pending:AbortController|undefined;
 let selected:GeoPoint|undefined;
 const matches=(a:GeoPoint,b:GeoPoint)=>a.lng===b.lng&&a.lat===b.lat;
 function pointChanged(){
  if(selected&&matches(selected,getPoint()))return;
  if(!selected)return;
  pending?.abort();pending=undefined;selected=undefined;
  write('Selected map point changed. Inspect regional geology for this point.');
 }
 async function inspect(){
  pending?.abort();
  const request=pending=new AbortController(), point=selected={...getPoint()};
  write(`Requesting regional geology at ${point.lat.toFixed(4)}, ${point.lng.toFixed(4)}…`);
  const owns=()=>pending===request&&!request.signal.aborted&&matches(point,getPoint());
  try{
   const result:GeologyResult=await loader(point,AbortSignal.any([request.signal,AbortSignal.timeout(15000)]));
   if(!owns()){if(pending===request)pointChanged();return;}
   if(!matches(result.point,point))throw Error('Provider result belongs to another point');
   write(`${result.point.lat.toFixed(4)}, ${result.point.lng.toFixed(4)} • ${result.units.length?result.units.map(u=>u.description+' ('+u.generalAgeCode+'; map code '+(u.originalMapCode||'not specified')+')').join('; '):'No source unit returned; unknown coverage'} • Retrieved ${result.retrievedAt}`);
  }catch(e){if(owns())write('Geology unavailable: '+String(e));else if(pending===request)pointChanged();}
 }
 return {inspect,pointChanged,dispose(){pending?.abort();pending=undefined;selected=undefined;}};
}
export function mountGeologyPanel(container:HTMLElement,getPoint:()=>GeoPoint){
 const el=document.createElement('section');el.innerHTML='<h2>Regional surface geology</h2><button type="button">Inspect selected point</button><p role="status">Regional geologic ages from USGS, 1999. Click to request at the selected point.</p><p>Coarse regional surface map, not local bedrock depth, subsurface reserves, geotechnical investigation or hazard certification.</p>';
 const source=document.createElement('a');source.href=GEOLOGY_TERMS;source.target='_blank';source.rel='noopener noreferrer';source.textContent='USGS data terms and citation';el.append(source);
 const credit=document.createElement('p');credit.textContent=GEOLOGY_CREDIT;el.append(credit);container.append(el);
 const output=el.querySelector('[role=status]')!;
 const probe=geologyProbe(getPoint,text=>output.textContent=text);
 el.querySelector('button')!.addEventListener('click',()=>void probe.inspect());
 return {pointChanged:probe.pointChanged,dispose(){probe.dispose();el.remove();}};
}
export function geologyOverlayUrl(){
 const url=new URL(GEOLOGY_LAYER+'/query');
 url.search=new URLSearchParams({f:'geojson',geometry:'116.5,7.5,121,12.8',geometryType:'esriGeometryEnvelope',inSR:'4326',outSR:'4326',spatialRel:'esriSpatialRelIntersects',outFields:'OBJECTID,TYPE,GLG,GEN_GLG',returnGeometry:'true',geometryPrecision:'4',maxAllowableOffset:'0.002',where:'1=1'}).toString();
 return url;
}
/** Fetch regional polygons once on demand; refuse truncated or malformed response. */
export async function loadGeologyOverlay(signal:AbortSignal){
 const response=await fetch(geologyOverlayUrl(),{signal});if(!response.ok)throw Error('USGS service HTTP '+response.status);
 const raw=await response.json();
 parseGeologyPoint(raw);
 if(raw.exceededTransferLimit||raw.features.length>=2000)throw Error('Regional geology response truncated');
 if(!raw.features.every((f:{geometry?:{type?:string}})=>f.geometry?.type==='Polygon'||f.geometry?.type==='MultiPolygon'))throw Error('Unexpected regional polygon geometry');
 return raw;
}
