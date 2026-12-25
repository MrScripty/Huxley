import test from 'node:test';
import assert from 'node:assert/strict';
import {exactAdministrativeOption,connectAdministrativeSelection,applyPendingAdministrativeSelection} from '../src/administrative-selection.ts';
test('map and index selections do not match parent, duplicate or similarly named areas',()=>{
 assert.equal(exactAdministrativeOption(['palawan-province','puerto-princesa','aborlan'],'aborlan'),'aborlan');
 assert.equal(exactAdministrativeOption(['palawan-province','puerto-princesa','aborlan'],'unknown'),null);
 assert.equal(exactAdministrativeOption(['palawan-province','puerto-princesa','aborlan'],'Aborlan'),null);
 assert.equal(exactAdministrativeOption(['aborlan','aborlan'],'aborlan'),null);
});
test('selection clears unknown/no geometry and latest pending event wins',()=>{
 let selector:{value:string;options:{value:string}[];dispatchEvent:(ev:Event)=>boolean}|undefined;
 let changes=0;
 const node={dataset:{} as Record<string,string>,querySelector:()=>selector} as unknown as HTMLElement;
 assert.equal(connectAdministrativeSelection(node,'aborlan'),'pending');
 assert.equal(connectAdministrativeSelection(node,null),'pending');
 selector={value:'palawan-province',options:[{value:''},{value:'palawan-province'},{value:'aborlan'}],dispatchEvent:()=>{changes++;return true}};
 applyPendingAdministrativeSelection(node);assert.equal(selector.value,'');assert.equal(changes,1);
 assert.equal(connectAdministrativeSelection(node,'aborlan'),'selected');assert.equal(selector.value,'aborlan');
 assert.equal(connectAdministrativeSelection(node,'unknown'),'unavailable');assert.equal(selector.value,'');
 assert.equal(connectAdministrativeSelection(node,null),'unavailable');assert.equal(selector.value,'');assert.equal(changes,4);
});
