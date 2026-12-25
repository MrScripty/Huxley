export type MapHealth='connecting'|'ready'|'partial'|'unavailable'|'context-lost';
export type RecoveryState={phase:MapHealth;message:string;retry:boolean;usable:boolean};
export const initialMapHealth:RecoveryState={phase:'connecting',message:'Connecting to map and terrain providers…',retry:false,usable:false};
export function recoverMap(state:RecoveryState,event:'ready'|'resource-error'|'initial-error'|'timeout'|'context-lost'|'context-restored'):RecoveryState{
 if(event==='ready')return {phase:'ready',message:'Map connected · select a point',retry:false,usable:true};
 if(event==='context-lost')return {phase:'context-lost',message:'Graphics context lost. Map interaction paused; source-backed sidebar remains available.',retry:true,usable:false};
 if(event==='context-restored')return {phase:'partial',message:'Graphics context restored. Some map resources may still need to reload.',retry:true,usable:true};
 if(event==='initial-error'||event==='timeout'||(event==='resource-error'&&!state.usable))return {phase:'unavailable',message:'Map unavailable. The provider or graphics system did not start. Source-backed sidebar remains available; retry when ready.',retry:true,usable:false};
 return {phase:'partial',message:'A map resource is unavailable; displayed coverage may be incomplete.',retry:true,usable:true};
}
/** Enables clear recovery without automatically retrying network providers. */
export function installMapRecovery(status:HTMLElement,main:HTMLElement,reload:()=>void=()=>location.reload()){
 const doc=status.ownerDocument,button=doc.createElement('button');
 button.type='button';button.textContent='Retry map';button.className='map-retry';button.hidden=true;
 button.setAttribute('aria-label','Retry loading the geographic map');
 status.insertAdjacentElement('afterend',button);
 let state=initialMapHealth, timer:ReturnType<typeof setTimeout>|undefined;
 const apply=()=>{
  status.textContent=state.message;button.hidden=!state.retry;
  for(const ctl of main.querySelectorAll<HTMLButtonElement>('[data-place],[data-key]'))ctl.disabled=!state.usable;
 };
 const emit=(event:Parameters<typeof recoverMap>[1])=>{state=recoverMap(state,event);apply();if(event==='ready'&&timer!==undefined){clearTimeout(timer);timer=undefined;}};
 button.addEventListener('click',reload);
 apply();
 timer=setTimeout(()=>{if(!state.usable)emit('timeout');},20000);
 return {emit,state:()=>state,attachCanvas:(canvas:HTMLCanvasElement)=>{
   canvas.addEventListener('webglcontextlost',()=>emit('context-lost'));
   canvas.addEventListener('webglcontextrestored',()=>emit('context-restored'));
 },dispose:()=>{if(timer!==undefined)clearTimeout(timer);button.remove();}};
}
