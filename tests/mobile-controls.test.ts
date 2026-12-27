import assert from 'node:assert/strict';
import test from 'node:test';
import {mountMobileControls} from '../src/mobile-controls.ts';
class FakeNode{
 parentNode:FakeNode|null=null;children:FakeNode[]=[];attributes:Record<string,string>={};hidden=false;className='';dataset:Record<string,string>={};ownerDocument={createElement:()=>new FakeNode()};
 get nextSibling(){if(!this.parentNode)return null;return this.parentNode.children[this.parentNode.children.indexOf(this)+1]??null;}
 append(...nodes:FakeNode[]){nodes.forEach(n=>this.appendChild(n));}
 appendChild(node:FakeNode){node.remove();this.children.push(node);node.parentNode=this;}
 insertBefore(node:FakeNode,next:FakeNode){node.remove();this.children.splice(this.children.indexOf(next),0,node);node.parentNode=this;}
 remove(){if(this.parentNode){const i=this.parentNode.children.indexOf(this);this.parentNode.children.splice(i,1);this.parentNode=null;}}
 querySelectorAll(){return this.children;}
 setAttribute(key:string,value:string){this.attributes[key]=value;}
}
test('mobile dock reparents same button nodes, desktop restores original ordering',()=>{
 const main=new FakeNode(),section=new FakeNode(),pad=new FakeNode(),after=new FakeNode(),button=new FakeNode();button.dataset.key='w';pad.append(button);main.append(section);section.append(pad,after);
 let handler:()=>void=()=>{};
 const media={matches:true,addEventListener(_:string,h:()=>void){handler=h},removeEventListener(){handler=()=>{}}};
 const dispose=mountMobileControls(main as unknown as HTMLElement,pad as unknown as HTMLElement,media as unknown as MediaQueryList);
 assert.equal(pad.parentNode?.className,'mobile-movement-dock');assert.equal(pad.children[0],button);assert.equal(button.attributes['aria-label'],'Move forward');
 media.matches=false;handler();assert.deepEqual(section.children,[pad,after]);media.matches=true;handler();assert.equal(pad.parentNode?.className,'mobile-movement-dock');
 dispose();assert.deepEqual(main.children,[section]);assert.deepEqual(section.children,[pad,after]);
});

test('same explicit start action travels with pad and restores exact probe order',()=>{
 const main=new FakeNode(),section=new FakeNode(),probe=new FakeNode(),pad=new FakeNode(),start=new FakeNode(),before=new FakeNode(),after=new FakeNode();
 main.append(section,probe);section.append(pad);probe.append(before,start,after);
 let handler=()=>{};const media={matches:true,addEventListener(_:string,h:()=>void){handler=h},removeEventListener(){}};
 const dispose=mountMobileControls(main as unknown as HTMLElement,pad as unknown as HTMLElement,media as unknown as MediaQueryList,start as unknown as HTMLElement);
 assert.equal(start.parentNode,pad.parentNode);assert.deepEqual(probe.children,[before,after]);
 media.matches=false;handler();assert.deepEqual(probe.children,[before,start,after]);
 media.matches=true;handler();assert.equal(start.parentNode,pad.parentNode);
 dispose();assert.deepEqual(probe.children,[before,start,after]);assert.deepEqual(section.children,[pad]);
});
