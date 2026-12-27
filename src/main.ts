import {installSupplementalFootprints,supplementalNotice} from './supplemental-footprints';
import maplibregl, {type Map as GLMap,type GeoJSONSource,type MapLayerMouseEvent} from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import './style.css';
import './mobile-controls.css';
import {mountMobileControls,permitsMovementKey} from './mobile-controls';
import {screening,solarPosition,type Point} from './geo';
import {Navigation} from './navigation';
import {cameraNotice, type Pose,type ActualPose} from './immersive-camera';
import './immersive-camera.css';
import {sources} from './catalog';
import {DemSampler} from './dem-sampler';
import {installSurveyTerrain} from './survey-terrain';
import {mountHazardsPanel} from './hazards/panel';
import {attachLivePanel} from './live-panel';
import {mountSocioeconomic} from './socioeconomic-panel';
import {installVegetation,treeNotice,buildingHeight} from './world';
import {nativeForestNotice} from './native-forest';
import {canopyGuideNotice,canopyGuideCenter} from './canopy-height-guide';
import {attachMaritimeStatistics} from './maritime-statistics';
import {attachUtilityStatistics} from './utility-statistics';
import {attachZonalSamples} from './zonal-samples';
import {mountModeledCatchments} from './modeled-catchments';
import {mountBathymetryPanel} from './bathymetry';
import {loadGeologyOverlay,GEOLOGY_CREDIT,mountGeologyPanel} from './geology/usgs';
import {installWorldCover,worldCoverInfo,appendWorldCoverCredit} from './worldcover';
import {renderBiodiversity} from './biodiversity';
import {attachFisheriesStatistics} from './fisheries-statistics';
import {installAdministrativeOverlay} from './administrative-overlay';
import {mountResources} from './resources-panel';
import {attachBusinessTourism} from './business-tourism';
import {mountConservationPanel} from './conservation/areas';
import {installSatellite,defaultSatelliteDate,satelliteDetails} from './satellite';
import {installSentinelCorridor} from './sentinel-corridor';
import {installTownDetail} from './sentinel-town-detail';
import {townDetailTiles} from './sentinel-town-detail-data';
import {installSentinelDetail,sentinelDetailInfo} from './sentinel-detail';
import {updateSceneTextureBrightness} from './scene-texture';
import {installRegionalSentinel,regionalSentinelInfo} from './sentinel-regional';
import {installDroneTexture,droneTextures,droneTextureNotice,droneTextureCredit,droneItemUrl} from './drone-texture';
import {attachObservedWeather} from './observed-weather';
import {attachElectricConnections} from './electric-connections';
import {mountClimatePanel} from './climate/normals';
import {installAtmosphere,atmosphereNotice} from './atmosphere';
import {mountPoiExplorer} from './poi-sample';
import {attachAirPassengerStatistics} from './air-passenger-statistics';
import {mountHydrologyPanel} from './hydrology/panel';
import {mountHydraulicPanel} from './hydrology/hydraulic-panel';
import {createHydraulicMapOverlay} from './hydrology/hydraulic-map-overlay';
import {mountHistoricalTidePanel} from './hydrology/tide-panel';
import {mountCanopyPreview} from './el-nido-canopy';
import {mountOpportunityContext} from './opportunity-context';
import {mountSolarResourcePanel} from './solar/resource-panel';
import {mountDailySolarPanel} from './solar/panel';
import {samplePath,renderProfile,profileNotice} from './terrain-profile';
import {attachPlanningZones} from './planning-zones';
import {installHistoricalHeightMode,pilotNotice,alternateLayer,describeHistoricalHeight,type HistoricalBuilding} from './building-height-alternate';
import {installBuildings,setBuildingsVisible,pickFeature,describeBuilding} from './buildings';
import {installStreetMaterial,streetMaterialNotice} from './street-material';
import {mountDiscoveryIndex} from './discovery-index';
import {demSampleSpacingM,displayDemElevation} from './hazards/provenance';
import {mountQuickPlaces} from './quick-places';
import {createFloodMapOverlay} from './hazards/map-overlay';
import {FrameClock,resolveMovement,clearHeldOnBlur} from './movement-input';
import {altitudeKey,flightNotice} from './flight-camera';
import {connectAdministrativeSelection} from './administrative-selection';
import {mainlandProbe,mainlandFallback,fitMainlandOverview,jumpToDestination} from './mainland-view';
import {installMapRecovery} from './map-recovery';
import './map-recovery.css';

const initial:Point=mainlandProbe;
type Mode='overview'|'walk'|'drive'|'fly';
let mode:Mode='overview', marker:maplibregl.Marker|undefined, point:Point=initial, map:GLMap;

let lastLight='';
let updateAtmosphere:ReturnType<typeof installAtmosphere>|undefined;
let navigation: Navigation|undefined;
let updateStreetMaterial:ReturnType<typeof installStreetMaterial>|undefined;
let sampler:DemSampler;
let refreshSurvey:ReturnType<typeof installSurveyTerrain>|undefined;
const root=document.getElementById('app')!;
root.innerHTML=`<header class="bar"><a class="brand" href="./">HUXLEY <small>PALAWAN</small></a><div class="tag">Island digital twin <span>·</span> Public-data preview</div><div class="mode" role="group" aria-label="Navigation mode"><button data-mode="overview" class="active">Overview</button><button data-mode="walk">Walk</button><button data-mode="drive">Drive</button><button data-mode="fly">Fly</button></div></header><main><div id="map" aria-label="Interactive terrain map"></div><div class="map-message" id="map-status" role="status">Connecting to terrain and map providers…</div><div id="map-layer-warning" class="map-layer-warning" role="status" hidden></div><div id="historical-building-height-banner" hidden role="status" style="position:absolute;z-index:2;top:58px;left:12px;max-width:min(70%,540px);padding:8px;background:#263c30;color:white;border-radius:5px"><span id="historical-building-height-banner-text">Historical height comparison: 342/1,380 qualified footprints. Other 3D buildings hidden.</span> <button type="button" id="historical-building-height-restore">Restore provider buildings</button></div><div id="travel-hud" hidden><div class="travel-reticle" aria-hidden="true"></div><div id="travel-readout"></div></div><aside><div class="aside-head"><p class="eyebrow">WORLD EXPLORER</p><h1>Palawan, Philippines</h1><p class="muted">Select a location on the map. Explore contiguous terrain and inspect source-backed geographic information.</p></div><section><h2>Navigate</h2><div class="places"></div><p id="nav-help" class="muted">Drag to pan, wheel to zoom, right-drag to rotate/tilt. W/A/S/D move the view; Q/E turn.</p><p class="muted" role="status" id="travel-status">Loading navigation.</p><div id="travel-settings" hidden><label for="travel-perspective">View</label><select id="travel-perspective"><option value="first">First person</option><option value="third">Third person</option></select><label for="travel-pitch">Look towards horizon</label><input id="travel-pitch" type="range" min="48" max="85" step="1" value="82"/><p class="muted" id="travel-camera-note"></p></div><div class="pad" aria-label="Movement controls"><button data-key="q" title="Rotate left">↶</button><button data-key="w" title="Forward">↑</button><button data-key="e" title="Rotate right">↷</button><button data-key="a" title="Move left">←</button><button data-key="s" title="Backward">↓</button><button data-key="d" title="Move right">→</button><div class="flight-pad" hidden><button data-key="r" aria-label="Ascend">＋</button><button data-key="f" aria-label="Descend">−</button></div></div></section><section><h2>Location probe</h2><div class="metrics"><div><label>Latitude</label><strong id="lat">—</strong></div><div><label>Longitude</label><strong id="lng">—</strong></div><div><label id="elevation-label">DEM elevation (nominal sample)</label><strong id="elevation">—</strong></div><div><label>Feature</label><strong id="feature">—</strong></div></div><p class="muted" id="feature-source">Click any point to inspect.</p><button type="button" id="travel-start-here" hidden>Start travel here</button></section><section><h2>Map layers</h2><label class="toggle"><input type="checkbox" id="terrain" checked/>Terrain in 3D</label><label class="toggle"><input type="checkbox" id="buildings" checked/>3D building footprints <small>illustrative wall/roof finishes; height estimates possible</small></label><label class="toggle"><input type="checkbox" id="historical-building-height"/>2023 historical building-height model · Puerto Princesa pilot</label><p id="historical-building-height-status" class="muted">Provider rendering heights (default).</p><p id="historical-building-height-note" class="muted"></p><label class="toggle"><input type="checkbox" id="supplemental-footprints"/>Additional AI-derived building footprints · Puerto Princesa pilot</label><label class="toggle"><input type="checkbox" id="supplemental-volumes" disabled/>Illustrative uniform 4 m volumes (not actual heights)</label><p id="supplemental-status" class="muted">Supplemental footprint overlay off (default).</p><p id="supplemental-note" class="muted"></p><label class="toggle"><input type="checkbox" id="landcover" checked/>Vegetation / land cover</label><label class="toggle"><input type="checkbox" id="canopy" checked/>Illustrative 3D canopy <small id="tree-note"></small></label><label class="toggle"><input type="checkbox" id="administrative"/>Municipal population areas</label><p id="administrative-status" class="muted">See 2024 census counts for simplified areas.</p><label class="toggle"><input type="checkbox" id="satellite"/>Historical NASA satellite</label><input type="date" id="satellite-date"/><p id="satellite-note" class="muted"></p><label class="toggle"><input type="checkbox" id="sentinel-regional" checked/>Terrain texture · Sentinel-2 mainland (2021)</label><p id="sentinel-regional-note" class="muted"></p><p class="muted" id="sentinel-regional-credit"></p><label class="toggle"><input type="checkbox" id="sentinel-detail" checked/>Higher-detail terrain textures · local samples and mainland corridor (2021)</label><p id="sentinel-detail-note" class="muted"></p><p class="muted">Four additional 2021 native-resolution windows (~9 m source pixels, about 10 km per side). Historical display-stretched WebP, not live or street-level imagery; unobserved pixels remain transparent and no terrain geometry is changed.</p><p id="sentinel-town-detail-note" class="muted" role="status"></p><div id="sentinel-town-places"></div><p class="muted">Puerto Princesa–Aborlan–Narra: contiguous stepped native source mosaic, 21 blocks (~9 m pixels); 98.1% valid across nominal footprint including water, not exact road coverage. Complete simplified mainland imagery footprint: 216 native source blocks, 130,930,459 of 131,023,891 native mainland cell centers valid (99.9287%); 93,432 unknown. Historical 2021, not full province/islet coverage or geometric accuracy.</p><p id="sentinel-corridor-note" class="muted" role="status"></p><div id="sentinel-corridor-places"></div><p class="muted" id="sentinel-credit"></p><label class="toggle"><input type="checkbox" id="worldcover"/>ESA WorldCover 2021 vegetation classes · 100 m preview</label><p id="worldcover-status" class="muted" role="status"></p><div id="worldcover-legend" hidden></div><label class="toggle"><input type="checkbox" id="geology"/>Regional USGS geological units</label><p id="geology-status" class="muted">1999 source, not parcel accuracy.</p><label class="toggle"><input type="checkbox" id="roads" checked/>Roads / transport</label><label class="toggle"><input type="checkbox" id="waterways" checked/>Waterways</label><label class="toggle"><input type="checkbox" id="pois" checked/>Places / mapped amenities</label></section><section><h2>Sunlight geometry</h2><label for="sun-date">Date and time, Philippine time (UTC+8)</label><input type="datetime-local" id="sun-date"/><div class="metrics"><div><label>Sun elevation</label><strong id="sun-elev">—</strong></div><div><label>Sun azimuth</label><strong id="sun-az">—</strong></div></div><p class="muted" id="sun-note">Geometric sun angle; no ray-traced shadows or solar-yield estimate.</p></section><section><h2>Low-elevation screening</h2><label for="flood-level">Selected elevation threshold (m above DEM datum)</label><div class="range"><input type="range" id="flood-level" min="0" max="50" step="1" value="5"/><output id="level">5 m</output></div><div id="flood-result" class="callout" role="status">Select a location.</div><p class="muted">Point comparison only. Does not model flood connectivity, rainfall, tides, storm surge, defenses or vertical datum differences. Not for evacuation, engineering or property decisions.</p></section><section id="economy"></section><section id="live-feeds"></section><section id="ports"></section><section id="utilities"></section><section><h2>Regional biodiversity</h2><div id="biodiversity"></div></section><section id="fisheries"></section><section id="resources"></section><section id="business-tourism"></section><section id="electric"></section><section id="air-passengers"></section><section id="planning-zones"></section><section><h2>Terrain profile</h2><p id="profile-note" class="muted"></p><button id="profile-start">Set start from probe</button><button id="profile-end">Set end from probe</button><label>Assumed speed (km/h)<input type="number" id="profile-speed" min="0.1" max="200" step="0.1" value="5"/></label><button id="profile-analyze">Analyze / refresh DEM samples</button><p id="profile-state" role="status">Choose two distinct probe points.</p><div id="profile-output"></div></section><section id="zonal"></section><section><h2>Sources & coverage</h2><p class="muted">Mapped and reference-only information are explicitly distinguished. Unavailable does not mean absent in the real world.</p><div id="sources"></div></section></aside></main>`;
mountMobileControls(document.querySelector('main')!,document.querySelector('.pad')!,undefined,document.querySelector('#travel-start-here')!);
mountQuickPlaces(document.querySelector('.places')!);
function el<T extends HTMLElement=HTMLElement>(id:string):T{return document.getElementById(id) as T;}
function write(id:string,value:string){el(id).textContent=value;}
const recovery=installMapRecovery(el('map-status'),document.querySelector('main')!);
write('tree-note',treeNotice);
const nativeForestControl=document.createElement('div');nativeForestControl.innerHTML='<label class="toggle"><input id="native-forest" type="checkbox" checked/>Native forest classification · 10 m (2021)</label><p id="native-forest-status" class="muted" role="status">Available when zooming in.</p><p id="native-forest-note" class="muted"></p>';el('tree-note').closest('label')!.after(nativeForestControl);write('native-forest-note',nativeForestNotice);
const canopyGuideControl=document.createElement('div');canopyGuideControl.innerHTML='<label class="toggle"><input id="canopy-guide" type="checkbox" checked/>Modeled canopy heights · local El Nido pilot</label><label class="toggle"><input id="canopy-placement-guide" type="checkbox" checked/>Refine local crown placement</label><button id="canopy-guide-place" type="button">Visit height pilot</button><p class="muted" id="canopy-guide-status" role="status"></p><p class="muted" id="canopy-guide-note"></p><a href="https://registry.opendata.aws/dataforgood-fb-forestsv2/" target="_blank" rel="noopener noreferrer">© Meta and WRI, 2026; source imagery © 2016 Vantor</a>';el('tree-note').closest('label')!.after(canopyGuideControl);write('canopy-guide-note',canopyGuideNotice);write('canopy-guide-status','No rendered trees with local modeled-height support.');
const livePanel=attachLivePanel(el('live-feeds'),()=>point);
attachObservedWeather(el('live-feeds'));
write('sentinel-credit',sentinelDetailInfo.attribution);
write('sentinel-regional-credit',regionalSentinelInfo.attribution);write('sentinel-regional-note',regionalSentinelInfo.notice);
write('sentinel-detail-note',sentinelDetailInfo.notice);
for(const place of [{id:'irawan',name:'Northern corridor',lng:118.64,lat:9.70},{id:'middle',name:'Central corridor',lng:118.558,lat:9.532},{id:'narra',name:'Narra corridor',lng:118.4039,lat:9.2694},{id:'north-south',name:'Southern north extension',lng:118.96,lat:10.08},{id:'north-mid',name:'Northern inland extension',lng:119.385,lat:10.70},{id:'north-tip',name:'Northern tip extension',lng:119.50,lat:11.34},{id:'south-west',name:'Southwest mainland',lng:117.385,lat:8.615},{id:'south-middle',name:'Southern inland mainland',lng:117.88,lat:8.96},{id:'south-central',name:'Central west mainland',lng:118.26,lat:9.50}]){const button=document.createElement('button');button.type='button';button.id='sentinel-corridor-'+place.id;button.textContent='Visit '+place.name;el('sentinel-corridor-places').append(button);button.addEventListener('click',()=>{if(!navigation||!recovery.state().usable)return;modeSet('overview');navigation.pauseAtMap();jumpToDestination(map,place.lng,place.lat,14);selectPoint(place);});}
for(const tile of townDetailTiles){const button=document.createElement('button');button.type='button';button.id='sentinel-town-'+tile.id;button.textContent='Visit '+tile.name+' texture';el('sentinel-town-places').append(button);button.addEventListener('click',()=>{if(!navigation||!recovery.state().usable)return;modeSet('overview');navigation.pauseAtMap();jumpToDestination(map,tile.center.lng,tile.center.lat,14);selectPoint(tile.center);});}
const droneControl=document.createElement('div');droneControl.innerHTML='<label class="toggle"><input id="drone-texture" type="checkbox" checked/>Local drone photography · ~0.3–0.8 m preview</label><div id="drone-places"></div><p id="drone-texture-status" class="muted" role="status">Preparing local imagery.</p><p class="muted" id="drone-texture-note"></p><div id="drone-credits" class="muted"></div>';el('sentinel-credit').after(droneControl);write('drone-texture-note',droneTextureNotice);
for(const tile of droneTextures){const button=document.createElement('button');button.type='button';button.id='drone-place-'+tile.id;button.textContent='Visit '+tile.name;el('drone-places').append(button);button.addEventListener('click',()=>{if(!navigation||!recovery.state().usable)return;modeSet('overview');navigation.pauseAtMap();jumpToDestination(map,tile.center.lng,tile.center.lat,tile.visitZoom??17);selectPoint(tile.center);});const credit=document.createElement('p'),link=document.createElement('a');link.href=droneItemUrl(tile);link.target='_blank';link.rel='noopener noreferrer';link.textContent=tile.name+' source record';credit.append(document.createTextNode(droneTextureCredit(tile)+' '),link);el('drone-credits').append(credit);}

void mountSocioeconomic(el('economy'));
attachMaritimeStatistics(el('ports'),(lng,lat)=>{if(!navigation)return;navigation.pauseAtMap();jumpToDestination(map,lng,lat,13);selectPoint({lng,lat});});
attachUtilityStatistics(el('utilities'));
renderBiodiversity(el('biodiversity'));
const canopyPreview=mountCanopyPreview(document.querySelector('aside')!,()=>point);
attachFisheriesStatistics(el('fisheries'));
void mountResources(el('resources'));
attachBusinessTourism(el('business-tourism'));
attachElectricConnections(el('electric'));
attachAirPassengerStatistics(el('air-passengers'));
mountOpportunityContext(document.querySelector('aside')!);
mountHydrologyPanel(document.querySelector('aside')!,()=>point);
mountHydraulicPanel(document.querySelector('aside')!,()=>point,createHydraulicMapOverlay(()=>map));
mountHistoricalTidePanel(document.querySelector('aside')!);
mountDailySolarPanel(document.querySelector('aside')!,()=>point);
attachPlanningZones(el('planning-zones'));
mountDiscoveryIndex(document.querySelector('aside')!,sources);
write('profile-note',profileNotice);
mountClimatePanel(document.querySelector('aside')!);
attachZonalSamples(el('zonal'));
const geologyPanel=mountGeologyPanel(document.querySelector('aside')!,()=>point);
const modeledCatchments=mountModeledCatchments(document.querySelector('aside')!,()=>point,p=>{if(!navigation||!recovery.state().usable)return;modeSet('overview');navigation.pauseAtMap();jumpToDestination(map,p.lng,p.lat,11);selectPoint(p);});
const bathymetryPanel=mountBathymetryPanel(document.querySelector('aside')!,()=>point,p=>{if(!navigation||!recovery.state().usable)return;modeSet('overview');navigation.pauseAtMap();jumpToDestination(map,p.lng,p.lat,9);selectPoint(p);});
const catalog=el('sources');
for(const source of sources){const item=document.createElement('article');item.className='source';const heading=document.createElement('div');const name=document.createElement(source.url?'a':'strong');name.textContent=source.name;if(name instanceof HTMLAnchorElement&&source.url){name.href=source.url;name.target='_blank';name.rel='noopener noreferrer';}const badge=document.createElement('span');badge.className='badge '+source.status.replaceAll(' ','-');badge.textContent=source.status;heading.append(name,badge);const detail=document.createElement('p');detail.textContent=source.detail;item.append(heading,detail);catalog.append(item);}
const themes={landcover:['landcover','landuse'], roads:['transportation','transportation_name'],waterways:['waterway'],pois:['poi','place']};
function mapStatus(v:string){write('map-status',v);}
const input=el<HTMLInputElement>('sun-date');
input.value=new Date(Date.now()+8*3600000).toISOString().slice(0,16);
const solarResource=mountSolarResourcePanel(input.closest('section')!,()=>point,input);
mountHazardsPanel(document.querySelector('aside')!,()=>point,()=>new Date(input.value+'+08:00'),createFloodMapOverlay(()=>map));
sampler=new DemSampler(updateProbe,12);
const highRes=new DemSampler(()=>{},14);
function updateSun(){
 const time=new Date(input.value+'+08:00');if(Number.isNaN(time.getTime()))return;
 const sun=solarPosition(time,point);write('sun-elev',sun.elevation.toFixed(1)+'°');write('sun-az',sun.azimuth.toFixed(1)+'°');
 write('sun-note',(sun.elevation<=0?'Sun below horizon. ':'')+atmosphereNotice);
 if(map)updateSceneTextureBrightness(map,sun.elevation);
 const lightKey=input.value+'|'+point.lat+'|'+point.lng+'|'+el<HTMLInputElement>('terrain').checked;if(map&&lastLight!==lightKey&&updateAtmosphere){updateAtmosphere(sun,el<HTMLInputElement>('terrain').checked);lastLight=lightKey;}
}
function updateProbe(){
 write('lat',point.lat.toFixed(5)+'°');write('lng',point.lng.toFixed(5)+'°');
 const terrain=sampler.sample(point);
 write('elevation',displayDemElevation(terrain));if(Math.abs(point.lat)<=85.05112878)write('elevation-label','DEM elevation (~'+Math.round(demSampleSpacingM(point.lat,12))+' m sampling; not accuracy)');
 const l=Number(el<HTMLInputElement>('flood-level').value);write('level',l+' m');write('flood-result',screening(terrain,l));updateSun();
}
function selectPoint(p:Point,event?:MapLayerMouseEvent){
  point=p;livePanel.pointChanged();geologyPanel.pointChanged();bathymetryPanel.pointChanged();modeledCatchments.pointChanged();solarResource.pointChanged();canopyPreview.pointChanged();
  if(!marker)marker=new maplibregl.Marker({color:'#f2b45d'}).setLngLat([p.lng,p.lat]).addTo(map);else marker.setLngLat([p.lng,p.lat]);
  write('feature','Map point');write('feature-source','No mapped feature selected.');
  if(event){const f=(map.getLayer(alternateLayer)?map.queryRenderedFeatures(event.point,{layers:[alternateLayer]})[0]:undefined)??pickFeature(map.queryRenderedFeatures(event.point));if(f){const props=f.properties??{};if(f.layer.id===alternateLayer){write('feature','Historical modeled building');write('feature-source',describeHistoricalHeight(props as HistoricalBuilding));}else if(f.sourceLayer==='building'||f.layer.id==='atlas-buildings'){const b=describeBuilding(props);write('feature',b.title);write('feature-source',b.description);}else{write('feature',String(props.name??props.class??props.type));write('feature-source','Mapped feature · '+String(f.sourceLayer??f.layer.id));}}}

  updateProbe();
}
function reportTravel(pose:Pose|null,actual:ActualPose|null){
 const hud=el('travel-hud'),out=el('travel-readout');hud.hidden=mode==='overview';
 if(!pose||!actual){out.textContent='Waiting for terrain-relative camera';for(const key of Object.keys(out.dataset))delete out.dataset[key];return;}
 const agl=actual.cameraM-pose.groundM;
 out.textContent=`${pose.perspective==='first'?'First':'Third'} person · ${pose.mode} · camera ${agl.toFixed(1)} m above sampled terrain · pitch ${actual.pitch.toFixed(1)}° · position ${pose.subject.lat.toFixed(5)}°, ${pose.subject.lng.toFixed(5)}°`;
 out.dataset.cameraAgl=String(agl);out.dataset.subjectLat=String(pose.subject.lat);out.dataset.subjectLng=String(pose.subject.lng);out.dataset.cameraLat=String(actual.camera.lat);out.dataset.cameraLng=String(actual.camera.lng);out.dataset.travelBearing=String(map.getBearing());out.dataset.targetPitch=String(pose.requestedPitch);out.dataset.actualPitch=String(actual.pitch);
}
function modeSet(next:Mode){if(!navigation||!recovery.state().usable)return;mode=next;refreshSurvey?.modeChanged();document.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach(b=>{b.classList.toggle('active',b.dataset.mode===next);b.setAttribute('aria-pressed',String(b.dataset.mode===next));});
 const materialLayers=updateStreetMaterial?.(next==='walk'||next==='drive')??0;
 write('travel-camera-note',cameraNotice+(materialLayers?' '+streetMaterialNotice:''));
 el('travel-camera-note').dataset.roadMaterialLayers=String(materialLayers);
 const start=el<HTMLButtonElement>('travel-start-here');start.hidden=next==='overview';start.textContent=next==='drive'?'Start drive here':next==='walk'?'Start walk here':'Start flight here';
 navigation.reset(next);document.querySelector<HTMLElement>('.flight-pad')!.hidden=next!=='fly';el('travel-settings').hidden=next==='overview';el('travel-hud').hidden=next==='overview';el<HTMLInputElement>('travel-pitch').value=next==='fly'?'65':'82';
 write('nav-help',next==='overview'?'Drag to pan, wheel to zoom, right-drag to rotate/tilt. W/A/S/D move the view; Q/E turn.':next==='drive'?'Click a nearby road and choose Start drive here to reposition. W/A/S/D drive, Q/E turn, even when stopped. Snaps to loaded eligible mapped roads; no vehicle physics or legal routing.':'W/A/S/D move; Q/E turn; choose first/third person and look angle. Click a point and choose Start here to reposition. Terrain-relative camera, not collision-safe simulation.'+(next==='fly'?' R/F change nominal altitude. '+flightNotice:''));
}
write('travel-camera-note',cameraNotice);
el<HTMLSelectElement>('travel-perspective').addEventListener('change',e=>navigation?.setPerspective((e.target as HTMLSelectElement).value==='third'?'third':'first'));
el<HTMLInputElement>('travel-pitch').addEventListener('input',e=>navigation?.setPitch(Number((e.target as HTMLInputElement).value)));
function move(key:string,dt:number){navigation?.step(key,dt);}
const keyset=new Set<string>();const frameClock=new FrameClock();clearHeldOnBlur(keyset,frameClock);
el('travel-start-here').addEventListener('click',()=>{if(!navigation||mode==='overview'||!recovery.state().usable)return;keyset.clear();frameClock.reset();navigation.startAt(point);});
function frame(now:number){const delta=frameClock.delta(now);if(recovery.state().usable)navigation?.stepIntent(resolveMovement(keyset),delta,altitudeKey(keyset));requestAnimationFrame(frame);}
document.addEventListener('keydown',e=>{if(!permitsMovementKey(e.target))return;const key=e.key.toLowerCase();if('wasdqerf'.includes(key)&&key.length===1){e.preventDefault();keyset.add(key);}});
document.addEventListener('keyup',e=>keyset.delete(e.key.toLowerCase()));
document.querySelectorAll<HTMLButtonElement>('[data-key]').forEach(b=>{b.addEventListener('pointerdown',e=>{b.setPointerCapture(e.pointerId);if(b.dataset.key)keyset.add(b.dataset.key);});for(const evt of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(evt,()=>{if(b.dataset.key)keyset.delete(b.dataset.key);});b.addEventListener('click',e=>{if(e.detail===0&&b.dataset.key)move(b.dataset.key,.25);});});
document.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach(b=>b.addEventListener('click',()=>modeSet(b.dataset.mode as Mode)));
document.querySelectorAll<HTMLButtonElement>('[data-place]').forEach(b=>b.addEventListener('click',()=>{const [lng,lat,zoom]=b.dataset.place!.split(',').map(Number);if(!navigation||!recovery.state().usable)return;navigation.pauseAtMap();if(zoom<10){modeSet('overview');fitMainlandOverview(map,mainlandFallback);selectPoint(initial);}else{jumpToDestination(map,lng,lat,zoom);selectPoint({lng,lat});}}));
function toggleLayers(id:keyof typeof themes){const visible=el<HTMLInputElement>(id).checked?'visible':'none';for(const layer of map.getStyle().layers??[]){if('source-layer' in layer&&themes[id].includes(layer['source-layer']??''))map.setLayoutProperty(layer.id,'visibility',visible);}}
for(const id of Object.keys(themes) as (keyof typeof themes)[])el(id).addEventListener('change',()=>{if(map?.isStyleLoaded())toggleLayers(id);});
el('terrain').addEventListener('change',()=>{if(refreshSurvey)refreshSurvey.terrainChanged();else if(map?.getSource('atlas-dem'))map.setTerrain(el<HTMLInputElement>('terrain').checked?{source:'atlas-dem',exaggeration:1}:null);navigation?.invalidatePose();updateProbe();});
let historicalMode:ReturnType<typeof installHistoricalHeightMode>|undefined;
el('buildings').addEventListener('change',()=>{if(historicalMode)historicalMode.visibility(el<HTMLInputElement>('buildings').checked);else if(map)setBuildingsVisible(map,el<HTMLInputElement>('buildings').checked);});
input.addEventListener('change',updateSun);el('flood-level').addEventListener('input',updateProbe);
let profileStart:Point|undefined,profileEnd:Point|undefined;
el('profile-start').addEventListener('click',()=>{profileStart={...point};write('profile-state','Start: '+point.lat.toFixed(4)+', '+point.lng.toFixed(4));el('profile-output').replaceChildren();});
el('profile-end').addEventListener('click',()=>{profileEnd={...point};write('profile-state','End: '+point.lat.toFixed(4)+', '+point.lng.toFixed(4));el('profile-output').replaceChildren();});
el('profile-analyze').addEventListener('click',()=>{
 const speed=Number(el<HTMLInputElement>('profile-speed').value);
 if(!profileStart||!profileEnd||!Number.isFinite(speed)||speed<=0||speed>200){write('profile-state','Choose two locations and a valid speed.');return;}
 try{const profile=samplePath([profileStart,profileEnd],p=>sampler.sample(p));renderProfile(el('profile-output'),profile,speed);write('profile-state',profile.complete?'Sampled profile ready.':'Partial sample; refresh after tiles load. No interpolation through unknown values.');}
 catch(err){write('profile-state',String(err));}
});
try {map=new maplibregl.Map({container:'map',style:'https://tiles.openfreemap.org/styles/liberty',center:[initial.lng,initial.lat],zoom:7.5,pitch:45,bearing:-20,maxPitch:85,maxZoom:22,attributionControl:{compact:true}});recovery.attachCanvas(map.getCanvas());map.addControl(new maplibregl.NavigationControl(),'top-right');map.addControl(new maplibregl.ScaleControl({unit:'metric'}),'bottom-left');
map.on('error',e=>{console.warn('Map provider error',e.error);const source='sourceId' in e?String(e.sourceId??''):'';if(source&&source!=='openmaptiles'){const label=el('map-layer-warning');label.hidden=false;label.textContent='Some map resources are unavailable; '+(source==='atlas-dem'?'terrain data may be incomplete.':'optional map layers may be incomplete.');return;}recovery.emit('resource-error');});
map.on('load',()=>{
 bathymetryPanel.attach(map);
 modeledCatchments.attach(map);
 map.addSource('atlas-dem',{type:'raster-dem',tiles:['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],encoding:'terrarium',tileSize:256,maxzoom:15,attribution:'Mapzen Terrain Tiles · <a href="https://registry.opendata.aws/terrain-tiles/">AWS</a> · SRTM/GMTED2010 courtesy U.S. Geological Survey'});
 if(el<HTMLInputElement>('terrain').checked)map.setTerrain({source:'atlas-dem',exaggeration:1});
 updateAtmosphere=installAtmosphere(map);updateSun();
 refreshSurvey=installSurveyTerrain(map,document.querySelector('aside')!,()=>el<HTMLInputElement>('terrain').checked,()=>mode==='overview');
 if(!installBuildings(map,el<HTMLInputElement>('buildings').checked)){el<HTMLInputElement>('buildings').disabled=true;el<HTMLInputElement>('historical-building-height').disabled=true;}else{historicalMode=installHistoricalHeightMode(map,visible=>setBuildingsVisible(map,visible),message=>{write('historical-building-height-status',message);el('historical-building-height-banner').hidden=!message.includes('candidate footprints qualified')&&!message.startsWith('Historical comparison active');el('historical-building-height-banner-text').textContent=message.startsWith('Historical comparison active')?'Historical comparison active; all 3D buildings currently hidden.':'Historical height comparison: 342/1,380 qualified footprints. Other 3D buildings hidden.';},undefined,()=>{el<HTMLInputElement>('historical-building-height').checked=false;});historicalMode.visibility(el<HTMLInputElement>('buildings').checked);const toggle=el<HTMLInputElement>('historical-building-height');toggle.addEventListener('change',()=>void historicalMode?.setMode(toggle.checked));el('historical-building-height-restore').addEventListener('click',()=>{toggle.checked=false;void historicalMode?.setMode(false);});if(toggle.checked)void historicalMode.setMode(true);}
 write('historical-building-height-note',pilotNotice);
 write('supplemental-note',supplementalNotice);
 const supplemental=installSupplementalFootprints(map,message=>write('supplemental-status',message));const supplements=el<HTMLInputElement>('supplemental-footprints'),volumes=el<HTMLInputElement>('supplemental-volumes');const updateSupplement=()=>{volumes.disabled=!supplements.checked;void supplemental.set(supplements.checked,volumes.checked);};supplements.addEventListener('change',updateSupplement);volumes.addEventListener('change',updateSupplement);if(supplements.checked)updateSupplement();
 updateStreetMaterial=installStreetMaterial(map);
 for(const id of Object.keys(themes) as (keyof typeof themes)[])toggleLayers(id);
 const admin=installAdministrativeOverlay(map,a=>{write('administrative-status',a.name+' · '+(a.population===null?'Population unavailable':a.population.toLocaleString()+' persons ('+a.asOf+')')+' · '+(a.scope==='highly-urbanized-city'?'independent HUC':'municipality')+' · simplified area');connectAdministrativeSelection(el('economy'),a.id);},status=>write('administrative-status',status));
 const adminBox=el<HTMLInputElement>('administrative');adminBox.addEventListener('change',()=>void admin(adminBox.checked));if(adminBox.checked)void admin(true);
 const satellite=installSatellite(map,message=>write('satellite-note',message+' '+satelliteDetails.notice+' '+satelliteDetails.attribution)), satBox=el<HTMLInputElement>('satellite'),satDate=el<HTMLInputElement>('satellite-date');
 satDate.value=defaultSatelliteDate;write('satellite-note',satelliteDetails.notice+' '+satelliteDetails.attribution);
 const changeSatellite=()=>{try{satellite(satBox.checked,satDate.value);}catch(e){write('satellite-note','Satellite unavailable: '+String(e));}};
 const regionalBox=el<HTMLInputElement>('sentinel-regional'),regional=installRegionalSentinel(map,message=>write('sentinel-regional-note',message));
 const changeRegional=()=>{try{regional(regionalBox.checked);}catch(e){write('sentinel-regional-note','Regional Sentinel imagery unavailable: '+String(e));}};
 regionalBox.addEventListener('change',changeRegional);if(regionalBox.checked)changeRegional();
 const detailBox=el<HTMLInputElement>('sentinel-detail'),detail=installSentinelDetail(map,message=>write('sentinel-detail-note',message)),townDetail=installTownDetail(map,message=>write('sentinel-town-detail-note',message)),corridor=installSentinelCorridor(map,message=>write('sentinel-corridor-note',message));
 const changeDetail=()=>{try{detail(detailBox.checked);townDetail(detailBox.checked);corridor(detailBox.checked);}catch(e){write('sentinel-detail-note','Sentinel-2 sample unavailable: '+String(e));}};
 detailBox.addEventListener('change',changeDetail);if(detailBox.checked)changeDetail();
 const droneBox=el<HTMLInputElement>('drone-texture'),drone=installDroneTexture(map,message=>write('drone-texture-status',message));droneBox.addEventListener('change',()=>drone(droneBox.checked));if(droneBox.checked)drone(true);
 satBox.addEventListener('change',changeSatellite);satDate.addEventListener('change',changeSatellite);if(satBox.checked)changeSatellite();
 mountConservationPanel(document.querySelector('aside')!,map);mountPoiExplorer(map,document.querySelector('aside')!);
 const wc=installWorldCover(map,message=>write('worldcover-status',message));
 const legend=el('worldcover-legend');appendWorldCoverCredit(legend);
 for(const [color,label] of worldCoverInfo.legend){const row=document.createElement('div');row.className='legend-row';const dot=document.createElement('span');dot.style.backgroundColor=color;row.append(dot,document.createTextNode(label));legend.append(row);}
 const wcBox=el<HTMLInputElement>('worldcover');wcBox.addEventListener('change',()=>{wc(wcBox.checked);legend.hidden=!wcBox.checked;});if(wcBox.checked){wc(true);legend.hidden=false;}
 let geologyRequest:AbortController|undefined;
 const geologyBox=el<HTMLInputElement>('geology');
 const updateGeology=async()=>{
 geologyRequest?.abort();if(!geologyBox.checked){if(map.getLayer('huxley-geology'))map.setLayoutProperty('huxley-geology','visibility','none');write('geology-status','Disabled · 1999 regional source');return;}
 if(map.getLayer('huxley-geology')){map.setLayoutProperty('huxley-geology','visibility','visible');write('geology-status','USGS regional layers; approximate age categories.');return;}
 const request=geologyRequest=new AbortController();write('geology-status','Loading regional geology…');
 try{
 let dataset=await loadGeologyOverlay(AbortSignal.any([request.signal,AbortSignal.timeout(30000)]));if(request!==geologyRequest||!geologyBox.checked)return;
 map.addSource('huxley-geology',{type:'geojson',data:dataset,attribution:GEOLOGY_CREDIT});
 map.addLayer({id:'huxley-geology',type:'fill',source:'huxley-geology',filter:['!',['in',['get','GEN_GLG'],['literal',['H2O','oth']]]],paint:{'fill-color':['match',['get','GEN_GLG'],'Q','#f2c56b','T','#de9658','N','#f1a860','K','#5d9d85','J','#87a9de','Mz','#81b1ad','Cz','#e7b578','#bb8dc1'],'fill-opacity':0.55}},map.getStyle().layers?.find(l=>l.type==='symbol')?.id);
 write('geology-status','Loaded USGS 1999 regional geological polygons. Colors indicate broad age codes. Click a point, inspect regional geology below.');
 }catch(err){if(request===geologyRequest&&!request.signal.aborted)write('geology-status','Regional geology unavailable: '+String(err));}
 };
 geologyBox.addEventListener('change',updateGeology);if(geologyBox.checked)void updateGeology();
 const refresh=installVegetation(map,()=>el<HTMLInputElement>('canopy').checked&&el<HTMLInputElement>('landcover').checked,(count,vertices,osm,historical,state,modeled,maxModeledHeight,refined)=>{const note=el('tree-note');note.dataset.treeCount=String(count);note.dataset.treeVertices=String(vertices);note.dataset.osmCandidates=String(osm??0);note.dataset.historicalCandidates=String(historical??0);note.dataset.treeState=state??'unknown';const guide=el('canopy-guide-status');guide.dataset.modeledTrees=String(modeled??0);guide.dataset.maxModeledHeight=String(maxModeledHeight??0);guide.dataset.refinedTrees=String(refined??0);guide.textContent=!el<HTMLInputElement>('canopy-guide').checked?'Modeled canopy disabled; illustrative dimensions / placement.':modeled?`${modeled} rendered illustrative trees use the local historical canopy-height guide; maximum scale ${maxModeledHeight} m; ${refined??0} also use local canopy-surface placement proxies.`:'No rendered trees with local modeled-height support; illustrative dimensions where forest support exists.';},()=>el<HTMLInputElement>('canopy-guide').checked,()=>el<HTMLInputElement>('canopy-placement-guide').checked,()=>el<HTMLInputElement>('native-forest').checked,s=>{const note=el('native-forest-status');for(const [k,v] of Object.entries(s))note.dataset[k]=String(v);const message=!s.enabled?'Native forest disabled; coarse 100 m historical fallback.':s.ready||s.pending||s.failed?`${s.ready} native tiles ready · ${s.pending} loading · ${s.failed} unavailable. Candidates: ${s.nativeCandidates} native · ${s.coarseCandidates} coarse fallback · ${s.osmConflicts} mapped OSM conflicts. ${s.pending||s.failed?'Coarse fallback used only for unavailable native tiles.':''}`:'No native tiles in local view; coarse historical fallback if supported.';if(note.textContent!==message)note.textContent=message;});el('native-forest').addEventListener('change',refresh);el('canopy').addEventListener('change',refresh);el('landcover').addEventListener('change',refresh);el('canopy-guide').addEventListener('change',()=>{el<HTMLInputElement>('canopy-placement-guide').disabled=!el<HTMLInputElement>('canopy-guide').checked;refresh();});el('canopy-placement-guide').addEventListener('change',refresh);el('canopy-guide-place').addEventListener('click',()=>{if(!navigation||!recovery.state().usable)return;modeSet('overview');navigation.pauseAtMap();jumpToDestination(map,canopyGuideCenter.lng,canopyGuideCenter.lat,17);selectPoint(canopyGuideCenter);});
 navigation=new Navigation(map,status=>write('travel-status',status),p=>highRes.sample(p),reportTravel);write('travel-status','Ready to explore.');fitMainlandOverview(map);selectPoint(initial);recovery.emit('ready');requestAnimationFrame(frame);
 });
 map.on('dragstart',()=>{if(mode!=='overview')modeSet('overview');navigation?.pauseAtMap();});map.on('click',e=>{selectPoint(e.lngLat,e);if(el<HTMLInputElement>('administrative').checked&&map.getLayer('huxley-administrative-fill')&&!map.queryRenderedFeatures(e.point,{layers:['huxley-administrative-fill']}).length){connectAdministrativeSelection(el('economy'),null);write('administrative-status','No matching source polygon at this point. Choose another area.');}});map.on('idle',updateProbe);
}catch(err){recovery.emit('initial-error');console.error(err);}
