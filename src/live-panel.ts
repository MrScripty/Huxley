import type {Point} from './geo'
import {requestFeed,snapshotStatus,feedReferences,type FeedKind,type Snapshot} from './live-feeds'
export function attachLivePanel(container:HTMLElement,getPoint:()=>Point) {
 const heading=document.createElement('h2');heading.textContent='Weather & marine conditions';container.append(heading)
 const note=document.createElement('p');note.className='muted';note.textContent='Open-Meteo modeled intervals, not station observations or navigation advice. Noncommercial hosted service only; see terms. Select a point and refresh manually.';container.append(note)
 const attribution=document.createElement('a');attribution.href='https://open-meteo.com/en/terms';attribution.textContent='Open-Meteo • data & service terms';attribution.target='_blank';attribution.rel='noopener noreferrer';container.append(attribution)
 const controls=new Map<FeedKind,{button:HTMLButtonElement;out:HTMLElement;ctrl?:AbortController;data?:Snapshot}>()
 const pointLabel=(p:Point)=>p.lat.toFixed(3)+', '+p.lng.toFixed(3)
 for(const kind of ['weather','marine'] as const){
 const button=document.createElement('button'),out=document.createElement('div');button.type='button';button.textContent=kind==='weather'?'Refresh land weather':'Refresh marine model';out.className='callout';out.setAttribute('role','status');out.textContent='Not requested.';container.append(button,out)
 const c={button,out} as (typeof controls extends Map<FeedKind,infer V>?V:never);controls.set(kind,c)
 button.addEventListener('click',async()=>{
 c.ctrl?.abort();const ctrl=new AbortController();c.ctrl=ctrl;const point={...getPoint()};c.data=undefined;out.textContent='Requesting model data for '+pointLabel(point)+'…'
 try {const s=await requestFeed(kind,point,ctrl.signal);if(c.ctrl!==ctrl||ctrl.signal.aborted)return;c.data=s;const current=getPoint();if(current.lat!==point.lat||current.lng!==point.lng){c.data=undefined;out.textContent='Selected point changed. Refresh for this point.';return}
 out.textContent=[snapshotStatus(s)+' • '+s.validAt,'Retrieved '+s.fetchedAt,'Requested: '+pointLabel(s.requested),'Model grid: '+pointLabel(s.grid),...s.readings.map(r=>r.label+': '+(r.value===null?'unavailable':r.value.toLocaleString(undefined,{maximumFractionDigits:2})+' '+r.unit))].join('\n')
 }catch(err){if(c.ctrl!==ctrl||ctrl.signal.aborted)return;out.textContent='Model unavailable: '+(err instanceof Error?err.message:'request failed')}
 })
 }
 const list=document.createElement('div'), h=document.createElement('h3');h.textContent='Public advisories & coverage';container.append(h,list)
 for(const d of feedReferences){const row=document.createElement('article');row.className='source';const title=document.createElement(d.url?'a':'strong');title.textContent=d.title;if(title instanceof HTMLAnchorElement&&d.url){title.href=d.url;title.target='_blank';title.rel='noopener noreferrer'}const detail=document.createElement('p');detail.textContent=d.status+' • '+d.detail;row.append(title,detail);list.append(row)}
 return {pointChanged(){for(const c of controls.values()){c.ctrl?.abort();c.ctrl=undefined;c.data=undefined;c.out.textContent='Selected point changed. Refresh for this point.'}},dispose(){for(const c of controls.values())c.ctrl?.abort();container.replaceChildren()}}
}
