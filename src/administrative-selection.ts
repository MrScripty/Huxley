/** Shared exact-area navigation from a map feature or source index.
 * A map hit may arrive before census data; hold only the latest exact ID until
 * the real selector exists. Never choose a similarly named or parent area. */
const SELECTOR='select[aria-label="Official statistical area"]';
export function exactAdministrativeOption(ids:readonly string[],id:string):string|null{
 return id&&ids.filter(value=>value===id).length===1?id:null;
}
export function connectAdministrativeSelection(container:HTMLElement,id:string|null):'selected'|'pending'|'unavailable'{
 const selector=container.querySelector<HTMLSelectElement>(SELECTOR);
 if(!selector){container.dataset.pendingAdministrativeArea=id??'';return 'pending';}
 delete container.dataset.pendingAdministrativeArea;
 const matched=id?exactAdministrativeOption([...selector.options].map(o=>o.value),id):null;
 selector.value=matched??'';selector.dispatchEvent(new Event('change',{bubbles:true}));return matched?'selected':'unavailable';
}
export function applyPendingAdministrativeSelection(container:HTMLElement):void{
 const id=container.dataset.pendingAdministrativeArea;
 if(id!==undefined)connectAdministrativeSelection(container,id||null);
}
