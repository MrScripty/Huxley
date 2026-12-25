type CatalogSource = {name:string;status:'mapped'|'live'|'on request'|'dated dataset'|'reference'|'unavailable';detail:string;url?:string};
export type Availability='mapped'|'historical'|'live-request'|'reference'|'unavailable'|'local-data'|'unverified';
export type DiscoveryEntry={id:string;title:string;category:string;status:Availability;period:string;scope:string;detail:string;url?:string;keywords?:string[]};
// Historical is a reference-date classification, not a deployment claim.
const historical:'historical'='historical';
/** Reference index only. These sources/periods are documented in companion
 * modules; presence here is not evidence that the associated UI is installed. */
export const companionIndex:DiscoveryEntry[]=[
 {id:'air-passengers',title:'Airport passenger movements',category:'Transport',status:'reference',period:'2024–2025 annual workbooks',scope:'Selected public civilian airports',detail:'CAAP recorded passenger movements, not travelers or live flight tracks. Companion dataset; UI availability unverified.',url:'https://www.caap.gov.ph/',keywords:['airport','aviation','transportation']},
 {id:'port-statistics',title:'Port cargo, passenger and ship calls',category:'Transport',status:'reference',period:'January–June 2025',scope:'Public port reporting areas',detail:'Philippine Ports Authority historical aggregates; not live ship positions.',url:'https://www.ppa.com.ph/',keywords:['maritime','harbour','harbor','ship']},
 {id:'climate-normals',title:'Climate normals and rainfall',category:'Environment',status:historical,period:'1991–2020',scope:'Station-specific Puerto Princesa, Coron and Cuyo',detail:'Long-term station averages, not point forecasts or all-island measurements.',url:'https://www.pagasa.dost.gov.ph/climate/climate-data',keywords:['temperature','rainfall','season']},
 {id:'conservation',title:'Protected areas and ECAN zoning',category:'Environment',status:'reference',period:'Layer dates and current approvals vary',scope:'Palawan public conservation mapping',detail:'OSM protected-area representation and PCSD/BMB references; not legally authoritative land-use permission.',url:'https://pcsd.gov.ph/about-pcsds/',keywords:['wildlife','park','zoning','marine']},
 {id:'electric-connections',title:'Electricity connections served',category:'Utilities',status:historical,period:'2024-12-31',scope:'Reported cooperative/service-area aggregates',detail:'NEA energization statistics; not uptime, grid topology or current outage telemetry.',url:'https://nea.gov.ph/',keywords:['power','electricity','service reliability']},
 {id:'household-utilities',title:'Household internet, drinking water and sanitation',category:'Utilities',status:historical,period:'2020 census; releases 2024',scope:'Palawan excluding PPC; PPC HUC separately',detail:'Household choices and access estimate, not fiber availability or water-system quality.',url:'https://rssomimaropa.psa.gov.ph/',keywords:['fiber','water','cell','internet','electricity']},
 {id:'geology',title:'Regional geological units',category:'Environment',status:'reference',period:'Legacy USGS Asia-Pacific map series',scope:'Regional-scale geological units',detail:'Regional map description, no parcel-level geology, mineral inventory or recent survey inferred.',url:'https://doi.org/10.3133/ofr97470F',keywords:['geologic','rocks','mineral','soil']},
 {id:'tourism-establishments',title:'Historical visitor and establishment counts',category:'Commerce',status:historical,period:'2021–2023 tourism; 2023 establishments',scope:'PSA/DOT Palawan tourism reporting and province/HUC establishment units',detail:'Recorded arrivals and operating establishments, not current occupancy, visitor spending or business profitability.',url:'https://rssomimaropa.psa.gov.ph/',keywords:['tourism','hotel','market','business']},
 {id:'zonal-tax',title:'Historical BIR zonal tax values',category:'Land',status:historical,period:'2017-12-23 effective schedule',scope:'Selected RDO36 schedule localities/classes',detail:'Administrative tax value, not market sale price or parcel appraisal. Current schedule must be verified.',url:'https://www.bir.gov.ph/zonal-values',keywords:['land value','tax','property','real estate']},
 {id:'biodiversity',title:'Regional biodiversity inventories',category:'Environment',status:historical,period:'2020–2024 reports and UNESCO profile (some observation dates unspecified)',scope:'Palawan terrestrial, freshwater and marine reporting regions',detail:'Species and habitat indicators, not precise animal locations, current abundance or local wildlife sightings.',url:'https://pcsd.gov.ph/',keywords:['wildlife','species','coral','mangrove','seagrass']},
 {id:'satellite',title:'Regional historical satellite imagery',category:'Terrain',status:'reference',period:'Selected daily observation date',scope:'Regional NASA GIBS MODIS imagery',detail:'Clouds and regional-scale resolution; not current street imagery.',url:'https://nasa-gibs.github.io/gibs-api-docs/',keywords:['satellite','imagery']},
 {id:'worldcover',title:'ESA WorldCover classified land cover',category:'Environment',status:historical,period:'2021 v200',scope:'10 m source classification; derived coverage may be coarser',detail:'Historical land-cover source, not current individual trees or surveyed canopy positions.',url:'https://esa-worldcover.org/en/data-access',keywords:['land cover','vegetation','tree','forest','canopy']},
 ...['Retail & shops','Food & drink','Accommodation','Business & services','Education','Health'].map(title=>({id:'poi-'+title.toLowerCase().replace(/[^a-z0-9]+/g,'-'),title,category:'Commercial/social maps',status:'reference' as const,period:'Loaded tiles at sampling time; source revision may vary',scope:'Partial local viewport',detail:'Source: OpenStreetMap volunteer mapping. Not complete listings or business census; no unobserved local opportunity inferred.',url:'https://www.openstreetmap.org/copyright',keywords:['poi','amenities','local places']}))
];
export function catalogEntries(baseCatalog:readonly CatalogSource[]):DiscoveryEntry[]{
  return baseCatalog.map((s,i)=>({id:'base-'+i,title:s.name,category:'Base atlas sources',status:s.status==='live'||s.status==='on request'?'live-request':s.status==='dated dataset'?'historical':s.status,period:'Provider-dependent; see source',scope:'Varies by source and map coverage',detail:s.detail+' Availability of this reference can differ from independently checked bundled datasets.',url:s.url}));
}
const normalized=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
export function searchDiscovery(entries:readonly DiscoveryEntry[],query:string,status?:Availability):DiscoveryEntry[]{
 const terms=normalized(query).split(/\s+/).filter(Boolean);
 return entries.filter(e=>(!status||e.status===status)&&terms.every(t=>normalized([e.title,e.category,e.period,e.scope,e.status,e.detail,...(e.keywords??[])].join(' ')).includes(t))).sort((a,b)=>a.title.localeCompare(b.title));
}
function obj(v:unknown):Record<string,unknown>|null{return v!==null&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:null}
function string(v:unknown):string|null{return typeof v==='string'&&v.trim()?v:null}
function members(v:unknown):Record<string,unknown>[] {return Array.isArray(v)?v.map(obj).filter((v):v is Record<string,unknown>=>v!==null):[]}
export function extractLocalEntries(file:'socioeconomic'|'resources-social'|'administrative-crosswalk'|'administrative-boundaries',payload:unknown):DiscoveryEntry[]{
 const root=obj(payload);if(!root)throw Error('Invalid data file');
 const entries:DiscoveryEntry[]=[];
 const bySource=new Map(members(root.sources).map(s=>[s.id,s]));
 if(file==='socioeconomic'){
  const pop=obj(root.population);const eco=obj(root.economy);
  if(!pop||!eco||typeof pop.asOf!=='string')throw Error('Invalid socioeconomic file');
  for(const a of members(pop.areas)){
   const id=string(a.id),name=string(a.name),level=string(a.level);
   const s=bySource.get(a.sourceId);
   if(!id||!name||!level||!s||typeof a.value!=='number'||!Number.isSafeInteger(a.value)||a.value<0||members(pop.areas).filter(p=>p.id===id).length!==1)continue;
   entries.push({id:'census:'+id,title:name+' population',category:'Population',status:'local-data',period:pop.asOf,scope:level+(a.parentId?' in Palawan statistical province':''),detail:'Published official census count available in local artifact; administrative area is not a mainland-island total.',url:string(s.url)??undefined,keywords:['census','people',name]});
  }
  for(const a of members(eco.areas)){
   const id=string(a.id);const s=bySource.get(a.gdpSourceId);
   const expected=id==='puerto-princesa'?'highly-urbanized-city':id==='palawan-province'?'province':null;
   const matching=members(pop.areas).filter(p=>p.id===id);
   const rows=members(eco.areas).filter(p=>p.id===id);
   if(!id||!expected||matching.length!==1||matching[0].level!==expected||rows.length!==1||!s||typeof a.realGdpPhp!=='number'||!Number.isFinite(a.realGdpPhp)||a.realGdpPhp<0||typeof eco.year!=='number'||!Number.isInteger(eco.year)||!string(eco.priceBasis)||eco.currency!=='PHP')continue;
   entries.push({id:'gdp:'+id,title:(id==='puerto-princesa'?'Puerto Princesa HUC':'Palawan province excluding PPC')+' GDP and sector shares',category:'Economy',status:'local-data',period:String(eco.year)+' ('+eco.priceBasis+')',scope:'Separate province/HUC reporting unit; no municipal GDP',detail:'Official real GDP, growth, per-capita and sector values from local artifact; not business income or property value.',url:string(s.url)??undefined,keywords:['economy','gross domestic product','industry','market']});
  }
 }else if(file==='resources-social'){
  if(!Array.isArray(root.series)||!Array.isArray(root.scopes))throw Error('Invalid resource series');
  const scopes=new Map(members(root.scopes).map(s=>[s.id,s]));
  for(const a of members(root.series)){
   const id=string(a.id),title=string(a.label),s=bySource.get(a.sourceId),scope=scopes.get(a.scopeId),values=obj(a.values);
   if(!id||!title||!s||!scope||!values)continue;
   const years=Object.entries(values).filter(([y,v])=>/^\d{4}$/.test(y)&&typeof v==='number'&&Number.isFinite(v)).map(([y])=>y).sort().reverse();
   if(!years.length)continue;
   entries.push({id:'resource:'+id,title,category:'Production and social',status:'local-data',period:years.join(', '),scope:string(scope.label)??'Unknown',detail:'Published historical series in '+(string(a.unit)??'source units')+'; no extrapolation to parcel or current status.',url:string(s.url)??undefined,keywords:[id,string(scope.geography)??'']});
  }
 }else if(file==='administrative-crosswalk'){
  const s=obj(root.source);
  if(!s||!Array.isArray(root.administrativeUnits))throw Error('Invalid administration crosswalk');
  for(const a of members(root.administrativeUnits)){
   const id=string(a.id),title=string(a.name),psgc=string(a.psgc10),level=string(a.level);
   if(!id||!title||!psgc||!level)continue;
   entries.push({id:'admin:'+id,title,category:'Administrative geography',status:'local-data',period:string(s.release)??'Unknown',scope:level,detail:'Official PSGC '+psgc+'. This is the identifier crosswalk, not independent proof of polygon coverage.',url:'https://psa.gov.ph/classification/psgc',keywords:[psgc,string(a.correspondenceCode9)??'']});
  }
 }else{
  const s=obj(root.source);if(root.type!=='FeatureCollection'||!s||!Array.isArray(root.features))throw Error('Invalid geometry');
  for(const f of members(root.features)){
   const p=obj(f.properties),g=obj(f.geometry);
   if(!p||!g||!['Polygon','MultiPolygon'].includes(String(g.type))||!Array.isArray(g.coordinates)||!g.coordinates.length)continue;
   const id=string(p.id),title=string(p.sourceName);if(!id||!title)continue;
   entries.push({id:'boundary:'+id,title:title+' mapped boundary',category:'Administrative geography',status:'local-data',period:'Provider record update '+(string(p.sourceUpdated)??'unknown')+'; record valid from '+(string(p.sourceValidFrom)??'unknown'),scope:'Simplified historical administrative outline',detail:'Present in local geometry file. Record metadata are not survey or geometry acquisition dates; approximate boundary only, not legal or cadastral authority.',url:string(s.url)??undefined,keywords:[string(p.psgc10)??'','polygon','zoning']});
  }
 }
 if(!entries.length)throw Error('No recognized local entries');
 return entries;
}
// Only explicitly mounted and unambiguous destinations. References retain their source links.
export type DiscoveryDestination={panelId:string;areaId?:string};
export function discoveryDestination(entry:DiscoveryEntry):DiscoveryDestination|null{
 if(entry.status==='unavailable'||entry.status==='unverified')return null;
 if(entry.id.startsWith('census:')||entry.id.startsWith('gdp:'))return {panelId:'economy',areaId:entry.id.slice(entry.id.indexOf(':')+1)};
 if(entry.id.startsWith('resource:'))return {panelId:'resources'};
 const panels:Record<string,string>={'air-passengers':'air-passengers','port-statistics':'ports','electric-connections':'electric','household-utilities':'utilities','tourism-establishments':'business-tourism','zonal-tax':'zonal','biodiversity':'biodiversity'};
 return panels[entry.id]?{panelId:panels[entry.id]}:null;
}
function goToDestination(container:HTMLElement,dest:DiscoveryDestination):boolean{
 const panel=container.querySelector<HTMLElement>('#'+dest.panelId);if(!panel)return false;
 if(dest.areaId){const selector=panel.querySelector<HTMLSelectElement>('select[aria-label="Official statistical area"]');if(!selector||![...selector.options].some(o=>o.value===dest.areaId))return false;selector.value=dest.areaId;selector.dispatchEvent(new Event('change',{bubbles:true}));}
 const heading=panel.querySelector<HTMLElement>('h2,h3')??panel;heading.tabIndex=-1;heading.focus({preventScroll:true});panel.scrollIntoView({block:'start'});return true;
}
const files=[['socioeconomic','data/socioeconomic.json'],['resources-social','data/resources-social.json'],['administrative-crosswalk','data/administrative-crosswalk.json'],['administrative-boundaries','data/administrative-boundaries.geojson']] as const;
export function mountDiscoveryIndex(container:HTMLElement,baseCatalog:readonly CatalogSource[],baseUrl=new URL('./',document.baseURI).href):()=>void {
 const section=document.createElement('section'),details=document.createElement('details'),title=document.createElement('summary');title.textContent='Find data & sources';details.append(title);section.append(details);
 const top=container.querySelector('.aside-head');if(top&&top.parentElement===container)top.after(section);else container.prepend(section);
 const desc=document.createElement('p');desc.className='muted';desc.textContent='Search datasets and areas; local-data means a readable bundled file, not necessarily a visible map layer. Legacy and reference entries do not promise current coverage or measurement.';
 const input=document.createElement('input');input.type='search';input.placeholder='Search fisheries, Coron, schools…';input.setAttribute('aria-label','Search atlas data');
 const filter=document.createElement('select');filter.setAttribute('aria-label','Data availability filter');for(const s of ['All availability','local-data','historical','mapped','live-request','reference','unavailable','unverified']){const o=document.createElement('option');o.value=s;o.textContent=s;filter.append(o);}
 const status=document.createElement('p');status.className='muted';status.setAttribute('role','status');const list=document.createElement('div');const actionStatus=document.createElement('p');actionStatus.className='muted';actionStatus.setAttribute('role','status');
 details.append(desc,input,filter,status,actionStatus,list);
 const controller=new AbortController();let entries=[...catalogEntries(baseCatalog),...companionIndex], pending=files.length;
 function render(){
  const q=searchDiscovery(entries,input.value,filter.value==='All availability'?undefined:filter.value as Availability);
  status.textContent=q.length+' matching entries'+(pending?' · '+pending+' bundled files being checked':' · bundled files checked')+'.';
  list.replaceChildren();
  for(const e of q.slice(0,40)){
   const card=document.createElement('article');card.className='source';const t=document.createElement('strong');t.textContent=e.title;card.append(t);
   for(const val of [e.status+' · '+e.category,e.period+' · '+e.scope,e.detail]){const p=document.createElement('p');p.textContent=val;card.append(p);}
   const destination=discoveryDestination(e);if(destination){const button=document.createElement('button');button.type='button';button.textContent='Open panel';button.setAttribute('aria-label','Open panel for '+e.title);button.addEventListener('click',()=>{actionStatus.textContent=goToDestination(container,destination)?'Opened '+e.title+'.':'Panel or exact area is not available. Source link remains available.'});card.append(button);}
   if(e.url&&/^https:\/\//.test(e.url)){const a=document.createElement('a');a.href=e.url;a.target='_blank';a.rel='noopener noreferrer';a.textContent='Source';card.append(a);}
   list.append(card);
  }
  if(q.length>40){const p=document.createElement('p');p.textContent='Showing first 40; refine search to find other entries.';list.append(p);}
 }
 input.addEventListener('input',render);filter.addEventListener('change',render);
 render();
 for(const [name,path] of files){
  fetch(new URL(path,baseUrl),{signal:controller.signal}).then(r=>{if(!r.ok)throw Error('file unavailable');return r.json();}).then(data=>{
   const extracted=extractLocalEntries(name,data);
   if(controller.signal.aborted)return;entries=entries.concat(extracted);
  }).catch(()=>{if(!controller.signal.aborted)entries.push({id:'unavailable:'+name,title:name.replace(/-/g,' ')+' bundled data',category:'Bundled files',status:'unavailable',period:'Unknown',scope:'Not verified',detail:'Local file could not be read or validated; no facts inferred.'});}).finally(()=>{if(!controller.signal.aborted){pending--;render();}});
 }
 return ()=>{controller.abort();section.remove();};
}
