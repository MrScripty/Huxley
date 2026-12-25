import type {Point} from './geo'
import {requestFeed,snapshotStatus,nextStatusChange,feedReferences,type FeedKind,type Snapshot} from './live-feeds'
export function attachLivePanel(container:HTMLElement,getPoint:()=>Point) {
 const heading=document.createElement('h2');heading.textContent='Weather & marine conditions';container.append(heading)
 const note=document.createElement('p');note.className='muted';note.textContent='Open-Meteo modeled intervals, not station observations or navigation advice. Noncommercial hosted service only; see terms. Select a point and refresh manually. The weather API prefers a land grid and the marine API prefers a sea grid; neither proves surface type or local representation.';container.append(note)
 const attribution=document.createElement('a');attribution.href='https://open-meteo.com/en/terms';attribution.textContent='Open-Meteo • data & service terms';attribution.target='_blank';attribution.rel='noopener noreferrer';container.append(attribution)
 const controls=new Map<FeedKind,{button:HTMLButtonElement;out:HTMLElement;ctrl?:AbortController;data?:Snapshot;timer?:ReturnType<typeof setTimeout>}>()
 const pointLabel=(p:Point)=>p.lat.toFixed(3)+', '+p.lng.toFixed(3)
 type Control = typeof controls extends Map<FeedKind,infer V>?V:never
 function clearTimer(c:Control){if(c.timer!==undefined)clearTimeout(c.timer);c.timer=undefined}
 function render(c:Control){
 clearTimer(c);const s=c.data;if(!s)return
 const now=Date.now();const status=snapshotStatus(s,now)
 c.out.textContent=[status+' • '+s.validAt,'Retrieved '+s.fetchedAt,'Requested: '+pointLabel(s.requested),'Model grid: '+pointLabel(s.grid)+' (about '+s.gridDistanceKm.toFixed(1)+' km from requested point)','Model interval: '+(s.intervalSeconds===null?'unknown':(s.intervalSeconds/60).toFixed(1)+' min'),...s.readings.map(r=>r.label+(r.label==='Precipitation'?' (interval accumulation)':'')+': '+(r.value===null?'unavailable':r.value.toLocaleString(undefined,{maximumFractionDigits:2})+' '+r.unit)),...(status==='stale interval'?['Refresh to request a newer interval.']:[])].join('\n')
 const next=nextStatusChange(s,now);if(next!==null)c.timer=setTimeout(()=>render(c),Math.max(1,Math.min(60000,next-now)))
 }
 const updateVisible=()=>{if(document.visibilityState==='visible')for(const c of controls.values())render(c)}
 document.addEventListener('visibilitychange',updateVisible)
 for(const kind of ['weather','marine'] as const){
 const button=document.createElement('button'),out=document.createElement('div');button.type='button';button.textContent=kind==='weather'?'Refresh land weather':'Refresh marine model';out.className='callout';out.setAttribute('role','status');out.textContent='Not requested.';container.append(button,out)
 const c={button,out} as (typeof controls extends Map<FeedKind,infer V>?V:never);controls.set(kind,c)
 button.addEventListener('click',async()=>{
 clearTimer(c);c.ctrl?.abort();const ctrl=new AbortController();c.ctrl=ctrl;const point={...getPoint()};c.data=undefined;out.textContent='Requesting model data for '+pointLabel(point)+'…'
 try {const s=await requestFeed(kind,point,ctrl.signal);if(c.ctrl!==ctrl||ctrl.signal.aborted)return;c.data=s;const current=getPoint();if(current.lat!==point.lat||current.lng!==point.lng){c.data=undefined;out.textContent='Selected point changed. Refresh for this point.';return}
  render(c)
 }catch(err){if(c.ctrl!==ctrl||ctrl.signal.aborted)return;out.textContent='Model unavailable: '+(err instanceof Error?err.message:'request failed')+'. Retry for the selected point; provider limits or network failure may prevent retrieval.'}
 })
 }
 const list=document.createElement('div'), h=document.createElement('h3');h.textContent='Public advisories & coverage';container.append(h,list)
 for(const d of feedReferences){const row=document.createElement('article');row.className='source';const title=document.createElement(d.url?'a':'strong');title.textContent=d.title;if(title instanceof HTMLAnchorElement&&d.url){title.href=d.url;title.target='_blank';title.rel='noopener noreferrer'}const detail=document.createElement('p');detail.textContent=d.status+' • '+d.detail;row.append(title,detail);list.append(row)}
 return {pointChanged(){for(const c of controls.values()){clearTimer(c);c.ctrl?.abort();c.ctrl=undefined;c.data=undefined;c.out.textContent='Selected point changed. Refresh for this point.'}},dispose(){document.removeEventListener('visibilitychange',updateVisible);for(const c of controls.values()){clearTimer(c);c.ctrl?.abort();c.data=undefined};container.replaceChildren()}}
}
