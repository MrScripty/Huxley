/** Keep actual map controls visible while moving; preserves original elements and handlers. */
export function mountMobileControls(main:HTMLElement,controls:HTMLElement,media:MediaQueryList=matchMedia('(max-width: 780px)'),start?:HTMLElement):()=>void{
 const doc=controls.ownerDocument,parent=controls.parentNode,next=controls.nextSibling;
 const startParent=start?.parentNode,startNext=start?.nextSibling;
 if(!parent||start&&!startParent)throw Error('Movement controls must have an original parent');
 const dock=doc.createElement('div');dock.className='mobile-movement-dock';dock.setAttribute('aria-label','Touch movement controls');dock.hidden=true;
 main.append(dock);
 const labels:Record<string,string>={w:'Move forward',a:'Move left',s:'Move backward',d:'Move right',q:'Turn left',e:'Turn right'};
 for(const button of controls.querySelectorAll<HTMLButtonElement>('button[data-key]')){
  const label=labels[button.dataset.key??''];if(label)button.setAttribute('aria-label',label);
 }
 function restore(){if(next&&next.parentNode===parent)parent!.insertBefore(controls,next);else parent!.appendChild(controls);if(start&&startParent){if(startNext&&startNext.parentNode===startParent)startParent.insertBefore(start,startNext);else startParent.appendChild(start);}}
 function sync(){if(media.matches){if(start)dock.append(start);dock.append(controls);dock.hidden=false;}else{restore();dock.hidden=true;}}
 media.addEventListener('change',sync);sync();
 return ()=>{media.removeEventListener('change',sync);restore();dock.remove();};
}
/** A movement button must work while focused; input/text fields still keep standard keyboard semantics. */
export function permitsMovementKey(target:EventTarget|null):boolean{
 if(!(target instanceof Element))return true;
 return !target.closest('input,select,textarea,a,[contenteditable=true],button:not([data-key])');
}
