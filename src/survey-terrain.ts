import maplibregl,{type Map as GLMap} from 'maplibre-gl';
import {insideSurveyView,parseSurveyRequest,readSurveyPack,surveyBounds,surveyProtocol,surveySource,type SurveyPack} from './survey-pack.ts';
const BASE='atlas-dem',SHADE='huxley-dem-hillshade';
/** Renderer-local opt-in. Analytic/immersive AWS source and caches remain untouched. */
export function installSurveyTerrain(map:GLMap,container:HTMLElement,terrainOn:()=>boolean,isOverview:()=>boolean){
 const section=document.createElement('section');section.innerHTML=`<h2>Local survey terrain (optional)</h2><details><summary>Load your own higher-resolution elevation tiles</summary><p>Choose a local Huxley Terrarium survey folder. Files are not uploaded or retained after reload. Source and accuracy are user-declared. Requires complete 256 px XYZ PNG tiles, no missing/transparent cells. Visual overview only; walk, drive, fly, elevation probe, flood, profile and sunlight analysis still use the AWS DEM.</p><label>Survey pack folder<input id="survey-pack" type="file" webkitdirectory multiple/></label><label class="toggle"><input type="checkbox" id="survey-enable" disabled/>Use local survey for overview</label><button id="survey-locate" type="button" disabled>Find surveyed area</button> <button id="survey-clear" type="button" disabled>Unload survey</button><p id="survey-proof" class="muted"></p><p id="survey-status" role="status" data-state="default">Default AWS terrain. No local pack loaded.</p><a href="https://github.com/MrScripty/Huxley/blob/main/docs/local-survey-terrain.md" target="_blank" rel="noopener noreferrer">Pack format and offline conversion</a></details>`;container.append(section);
 const input=section.querySelector<HTMLInputElement>('#survey-pack')!,enable=section.querySelector<HTMLInputElement>('#survey-enable')!,clear=section.querySelector<HTMLButtonElement>('#survey-clear')!,locate=section.querySelector<HTMLButtonElement>('#survey-locate')!,proof=section.querySelector<HTMLParagraphElement>('#survey-proof')!,status=section.querySelector<HTMLParagraphElement>('#survey-status')!;
 let pack:SurveyPack|null=null,epoch=0,active=false,switching=false,failed=false,shadeHidden=false,shadeVisibility:unknown;const served=new Set<string>();
 function setStatus(message:string,state:string){if(status.textContent!==message)status.textContent=message;status.dataset.state=state;if(state!=='active')delete status.dataset.renderedElevation;}
 function restore(){
  if(active||map.getTerrain()?.source===surveySource){map.setTerrain(null);active=false;}
  if(terrainOn()&&map.getTerrain()?.source!==BASE)map.setTerrain({source:BASE,exaggeration:1});
  else if(!terrainOn()&&map.getTerrain())map.setTerrain(null);
  if(shadeHidden){if(map.getLayer(SHADE))map.setLayoutProperty(SHADE,'visibility',shadeVisibility);shadeHidden=false;shadeVisibility=undefined;}
 }
 function detach(){restore();if(map.getSource(surveySource))map.removeSource(surveySource);}
 function enough(){if(!pack||!enable.checked||!terrainOn()||!isOverview()||failed)return false;
  const b=map.getBounds();return insideSurveyView(pack.manifest,{west:b.getWest(),east:b.getEast(),south:b.getSouth(),north:b.getNorth()},map.getZoom());}
 // Do not attach while moving: leave an existing view immediately if bounds
 // stop qualifying, then evaluate a new source once movement settles.
 function refresh(allowEnter=true){if(!pack||switching)return;switching=true;
  try{
   if(!enough()){restore();if(failed)setStatus('The local tile could not render. AWS terrain restored; toggle off/on to retry.','failed');
    else if(!enable.checked)setStatus('Pack loaded but disabled. Default AWS terrain.','loaded');
    else if(!isOverview())setStatus('AWS terrain in travel modes. Local survey is overview-only.','fallback');
    else if(!terrainOn())setStatus('Enable Terrain in 3D to use this pack.','fallback');
    else setStatus('Outside complete survey view or too far out. Zoom within pack bounds; using AWS terrain.','fallback');return;}
   if(active||!allowEnter)return;
   if(!pack)return;
   const m=pack.manifest,b=surveyBounds(m);
   if(!map.getSource(surveySource))map.addSource(surveySource,{type:'raster-dem',tiles:[surveyProtocol+'://{z}/{x}/{y}.png'],encoding:'terrarium',tileSize:256,minzoom:m.zoom,maxzoom:m.zoom,bounds:[b.west,b.south,b.east,b.north],attribution:'User-supplied survey terrain · unchecked accuracy'});
   map.setTerrain(null);
   if(map.getLayer(SHADE)){shadeVisibility=map.getLayoutProperty(SHADE,'visibility')??'visible';map.setLayoutProperty(SHADE,'visibility','none');shadeHidden=true;}
   map.setTerrain({source:surveySource,exaggeration:1});active=true;
   setStatus('Local terrain selected for visual rendering; accuracy unchecked. Analytical elevations still use AWS.','active');
  }catch{failed=true;try{restore();}catch{}setStatus('Local survey unavailable. Reverting to default AWS terrain.','failed');}
  finally{switching=false;}
 }
 maplibregl.addProtocol(surveyProtocol,async (params,abort)=>{const key=parseSurveyRequest(params.url),data=key&&pack?.tiles.get(key);
   if(abort.signal.aborted)throw new DOMException('Tile cancelled','AbortError');
   if(!data||!key)throw Error('Local survey tile outside validated pack');
   served.add(key);status.dataset.servedTiles=String(served.size);return {data:data.slice(0)};
 });
 map.on('move',()=>{if(active&&!enough())refresh(false);});map.on('moveend',()=>refresh());
 map.on('resize',()=>refresh());
 map.on('error',e=>{if('sourceId' in e&&e.sourceId===surveySource&&active){failed=true;status.dataset.lastError=e.error?.message??'Local source error';queueMicrotask(()=>refresh());}});
 // Status receipt is renderer-derived at the camera target only; not an analysis.
 function receipt(){if(!active||!served.size)return;if(map.getTerrain()?.source===surveySource){const h=map.queryTerrainElevation(map.getCenter());if(h!==null&&Number.isFinite(h)&&status.dataset.renderedElevation!==String(h))status.dataset.renderedElevation=String(h);}}
 map.on('render',receipt);map.on('idle',receipt);
 function unload(){epoch++;enable.checked=false;enable.disabled=true;input.value='';clear.disabled=true;locate.disabled=true;proof.textContent='';failed=false;try{detach();}finally{pack=null;served.clear();delete status.dataset.servedTiles;delete status.dataset.lastError;setStatus('Default AWS terrain. No local pack loaded.','default');}}
 clear.addEventListener('click',unload);locate.addEventListener('click',()=>{if(!pack||!isOverview()){setStatus('Select Overview before locating the survey area.','fallback');return;}const b=surveyBounds(pack.manifest,1);map.jumpTo({center:[(b.west+b.east)/2,(b.south+b.north)/2],zoom:Math.min(22,pack.manifest.zoom+3),pitch:35});refresh();});enable.addEventListener('change',()=>{failed=false;refresh();});
 input.addEventListener('change',async()=>{
  const files=[...(input.files??[])];if(!files.length)return;
  const seq=++epoch;enable.disabled=true;enable.checked=false;clear.disabled=false;locate.disabled=true;failed=false;
  try{detach();pack=null;served.clear();delete status.dataset.servedTiles;delete status.dataset.lastError;proof.textContent='';setStatus('Validating local manifest and every PNG tile…','validating');const next=await readSurveyPack(files);if(seq!==epoch)return;
   pack=next;const m=next.manifest,b=surveyBounds(m);proof.textContent=`${m.source} · ${m.surveyDate} · ${m.license} · datum ${m.verticalDatum} · native source spacing ${m.nativeSpacingM} m (declared) · ${next.tiles.size} complete tiles at z${m.zoom} · ${b.west.toFixed(5)}, ${b.south.toFixed(5)} – ${b.east.toFixed(5)}, ${b.north.toFixed(5)}. Enter this area at zoom ${m.zoom+1} or closer. The outer tile margin is excluded for safety.`;
   input.value='';enable.disabled=false;locate.disabled=false;setStatus('Pack validated for structure and complete image coverage only. Enable to preview in overview.','loaded');
  }catch(err){if(seq!==epoch)return;pack=null;input.value='';setStatus('Pack rejected: '+(err instanceof Error?err.message:String(err)),'rejected');enable.disabled=true;}
 });
 map.once('remove',()=>{epoch++;maplibregl.removeProtocol(surveyProtocol);pack=null;});
 // Explicit 3D checkbox owns the default terrain change. Unselected survey
 // state and map event observers never read/mutate the default terrain.
 return {modeChanged:()=>refresh(false),terrainChanged:()=>{if(pack)refresh();else{const current=map.getTerrain();if(terrainOn()&&current?.source!==BASE)map.setTerrain({source:BASE,exaggeration:1});else if(!terrainOn()&&current)map.setTerrain(null);}}};
}
