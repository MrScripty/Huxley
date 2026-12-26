import test from 'node:test';
import assert from 'node:assert/strict';
import {installSurveyTerrain} from '../src/survey-terrain.ts';
import type {Map as GLMap} from 'maplibre-gl';

test('unselected survey render, resize, move and mode transitions never touch AWS terrain; explicit toggle still works',()=>{
 const listeners=new Map<string,Array<(...args:any[])=>void>>(),calls:string[]=[];
 let current:{source:string}|null={source:'atlas-dem'}, enabled=true;
 const map={
  on(name:string,fn:(...args:any[])=>void){listeners.set(name,[...(listeners.get(name)??[]),fn]);},
  once(name:string,fn:(...args:any[])=>void){listeners.set(name,[...(listeners.get(name)??[]),fn]);},
  getTerrain(){calls.push('getTerrain');return current;},
  setTerrain(value:{source:string}|null){calls.push('setTerrain:'+String(value?.source));current=value;},
 } as unknown as GLMap;
 const datasetOps:string[]=[];
 const status={textContent:'Default AWS terrain. No local pack loaded.',dataset:new Proxy({state:'default'},{set(target,key,value){datasetOps.push('write:'+String(key));return Reflect.set(target,key,value);},deleteProperty(target,key){datasetOps.push('delete:'+String(key));return Reflect.deleteProperty(target,key);}})};
 const element={innerHTML:'',querySelector(name:string){return name==='#survey-status'?status:{addEventListener(){}};}};
 const prev=globalThis.document;Object.defineProperty(globalThis,'document',{value:{createElement(){return element;}},configurable:true});
 try {
  const survey=installSurveyTerrain(map,{append(){}} as unknown as HTMLElement,()=>enabled,()=>true);
  for(let i=0;i<10;i++){for(const event of ['render','idle','move','moveend','resize'])for(const fn of listeners.get(event)??[])fn();survey.modeChanged();}
  assert.deepEqual(calls,[]);assert.deepEqual(datasetOps,[]);
  enabled=false;survey.terrainChanged();assert.deepEqual(calls,['getTerrain','setTerrain:undefined']);assert.equal(current,null);
  calls.length=0;enabled=true;survey.terrainChanged();assert.deepEqual(calls,['getTerrain','setTerrain:atlas-dem']);assert.deepEqual(current,{source:'atlas-dem',exaggeration:1});
  calls.length=0;for(const event of ['render','idle','move','moveend','resize','remove'])for(const fn of listeners.get(event)??[])fn();assert.deepEqual(calls,[]);
 }finally{if(prev===undefined)Reflect.deleteProperty(globalThis,'document');else Object.defineProperty(globalThis,'document',{value:prev,configurable:true});}
});
