import {mountAgriculturalPlanning} from './agricultural-planning.ts';
import {mountFarmgate} from './farmgate-prices.ts';
import {mountRecentPalay} from './land-resource-snapshot.ts';
import {mountWatershedContext} from './watershed-context.ts';
type ResourceDataset={schemaVersion:number;sources:{id:string;title:string;url:string;release:string;license:string}[];scopes:{id:string;label:string;geography:string}[];series:{id:string;label:string;unit:string;sourceId:string;scopeId:string;values:Record<string,number>}[]};
export async function mountResources(container:HTMLElement){
 const title=document.createElement('h2');title.textContent='Resource and social indicators';container.append(title);mountRecentPalay(container);mountAgriculturalPlanning(container);mountWatershedContext(container);mountFarmgate(container);
 const note=document.createElement('p');note.className='muted';note.textContent='Loading dated PSA series…';container.append(note);
 try{const response=await fetch(new URL('data/resources-social.json',document.baseURI));if(!response.ok)throw Error('HTTP '+response.status);const d:ResourceDataset=await response.json();if(d.schemaVersion!==1||!Array.isArray(d.series))throw Error('Unsupported dataset');
  note.textContent='Official historical production and social series, not forecasts. Scope differs between series.';
  const select=document.createElement('select');select.setAttribute('aria-label','Resource indicator');for(const s of d.series){const o=document.createElement('option');o.value=s.id;o.textContent=s.label;select.append(o);}const out=document.createElement('div');out.className='callout';const cite=document.createElement('div');container.append(select,out,cite);
  const update=()=>{const s=d.series.find(x=>x.id===select.value);if(!s)return;const scope=d.scopes.find(x=>x.id===s.scopeId),src=d.sources.find(x=>x.id===s.sourceId);out.textContent=[scope?.label??'Unknown scope',scope?.geography??'',...Object.entries(s.values).map(([year,value])=>year+': '+value.toLocaleString()+' '+s.unit)].join('\n');cite.replaceChildren();if(src){const a=document.createElement('a');a.textContent=src.title;a.href=src.url;a.rel='noopener noreferrer';a.target='_blank';const p=document.createElement('p');p.textContent=src.release+' · '+src.license;cite.append(a,p);}};
  select.addEventListener('change',update);update();
 }catch(e){note.textContent='Resource statistics unavailable: '+String(e);}
}
