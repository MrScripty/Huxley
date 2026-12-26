import test from 'node:test';
import assert from 'node:assert/strict';
import {validateSurveyManifest,surveyBounds,insideSurveyView,expectedSurveyTiles,parseSurveyRequest,validateSurveyPngHeader,readSurveyPack,type SurveyManifest} from '../src/survey-pack.ts';
const good={schemaVersion:1,source:'Local survey',license:'Obtained permission',surveyDate:'2025-01-01',verticalDatum:'Local orthometric',nativeSpacingM:1,zoom:17,minX:108766,maxX:108768,minY:61971,maxY:61973};
function png({width=256,depth=8,color=2,extra='',truncated=false}={}){
 const chunk=(name:string,bytes:Buffer)=>{const h=Buffer.alloc(8);h.writeUInt32BE(bytes.length);h.write(name,4);return Buffer.concat([h,bytes,Buffer.alloc(4)]);};
 const head=Buffer.alloc(13);head.writeUInt32BE(width);head.writeUInt32BE(256,4);head[8]=depth;head[9]=color;
 const result=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',head),...(extra?[chunk(extra,Buffer.alloc(1))]:[]),chunk('IDAT',Buffer.from([1,2])),chunk('IEND',Buffer.alloc(0))]);
 const bytes=truncated?result.subarray(0,result.length-2):result;return Uint8Array.from(bytes).buffer;
}
const file=(name:string,data:string|ArrayBuffer)=>{const bytes=typeof data==='string'?new TextEncoder().encode(data).buffer:data;return {name:name.split('/').at(-1)!,size:bytes.byteLength,webkitRelativePath:'pack/'+name,arrayBuffer:async()=>bytes,text:async()=>new TextDecoder().decode(bytes)};};
const files=(manifest=good)=>[file('survey.json',JSON.stringify(manifest)),...expectedSurveyTiles(manifest as SurveyManifest).map(k=>file(k,png()))];
test('metadata is strict and coverage rectangle is bounded',()=>{
 const m=validateSurveyManifest(good);assert.equal(expectedSurveyTiles(m).length,9);assert.equal(m.verticalDatum,'Local orthometric');
 for(const change of [{schemaVersion:2},{license:''},{source:' '},{verticalDatum:null},{surveyDate:'tomorrow'},{nativeSpacingM:NaN},{zoom:20},{minX:0},{maxY:999999},{maxX:108767},{maxY:62100}])assert.throws(()=>validateSurveyManifest({...good,...change}));
 // Do not trust inherited keys or unexpected ad-hoc controls.
 assert.equal(Object.hasOwn(validateSurveyManifest({...good,url:'https://example.com'}),'url'),false);
});
test('derived coverage and one-tile interior fallback',()=>{
 const m=validateSurveyManifest(good),outer=surveyBounds(m),inner=surveyBounds(m,1);
 assert.ok(outer.west<inner.west&&outer.north>inner.north);
 assert.equal(insideSurveyView(m,inner,18),true);assert.equal(insideSurveyView(m,inner,17),false);
 assert.equal(insideSurveyView(m,outer,18),false);assert.equal(insideSurveyView(m,{...inner,west:inner.west-.001},20),false);
 assert.equal(insideSurveyView(m,{...inner,north:NaN},20),false);
});
test('only local protocol matched and normalized',()=>{
 assert.equal(parseSurveyRequest('huxley-survey://17/108766/61971.png'),'17/108766/61971.png');
 for(const bad of ['https://17/1/1.png','huxley-survey://17/../1.png','huxley-survey://17/1/1.jpg','huxley-survey://17/1/1.png?x=5'])assert.equal(parseSurveyRequest(bad),null);
});
test('PNG dimensions and data channels checked before decode',()=>{
 validateSurveyPngHeader(png());validateSurveyPngHeader(png({color:6}));
 for(const bad of [png({width:512}),png({depth:16}),png({color:3}),png({extra:'gAMA'}),png({extra:'tRNS'}),png({extra:'acTL'}),png({truncated:true})])assert.throws(()=>validateSurveyPngHeader(bad));
});
test('folder requires complete unique exact addressed tiles before activation',async()=>{
 let seen=0;const pack=await readSurveyPack(files(),async()=>{seen++;});assert.equal(seen,9);assert.equal(pack.tiles.size,9);
 for(const broken of [files().slice(0,-1),[...files().slice(0,-1),files()[1]], [...files().slice(0,-1),file('17/108768/61973.exe',png())]])await assert.rejects(readSurveyPack(broken,async()=>{}));
 await assert.rejects(readSurveyPack(files(),async()=>{throw Error('Decoder rejected tile');}),/Decoder rejected/);
});
