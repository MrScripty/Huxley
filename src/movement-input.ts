export type TravelKey='w'|'a'|'s'|'d'|'q'|'e';
export type MovementIntent={turn:number;offsetDegrees:number;moving:boolean};
const key=(held:ReadonlySet<string>,positive:TravelKey,negative:TravelKey)=>Number(held.has(positive))-Number(held.has(negative));
/** Resolve the held-key set to a single normalized movement and a single rotation. */
export function resolveMovement(held:ReadonlySet<string>):MovementIntent {
 const forward=key(held,'w','s'), right=key(held,'d','a'),turn=key(held,'e','q');
 return {turn,offsetDegrees:Math.atan2(right,forward)*180/Math.PI,moving:forward!==0||right!==0};
}
export class FrameClock {
 private previous:number|null=null;
 private readonly maxDelta:number;
 constructor(maxDelta=.06){this.maxDelta=maxDelta;}
 reset(){this.previous=null;}
 delta(now:number){
  if(!Number.isFinite(now)){this.reset();return 0;}
  const before=this.previous;this.previous=now;
  if(before===null||now<before)return 0;
  return Math.max(0,Math.min((now-before)/1000,this.maxDelta));
 }
}
/** Clearing held keys on background transitions prevents stale motion on resumed tabs. */
export function clearHeldOnBlur(held:Set<string>,clock:FrameClock,win:Window=window,doc:Document=document):()=>void{
 const clear=()=>{held.clear();clock.reset();};
 win.addEventListener('blur',clear);
 const visibility=()=>{if(doc.hidden)clear();};
 doc.addEventListener('visibilitychange',visibility);
 return ()=>{win.removeEventListener('blur',clear);doc.removeEventListener('visibilitychange',visibility);clear();};
}
