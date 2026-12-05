import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import sharp from 'sharp';
test('un aviso push se muestra sin tener ventanas abiertas',async()=>{
 const handlers={};let displayed;const self={addEventListener:(name,handler)=>{handlers[name]=handler},registration:{showNotification:async(title,options)=>{displayed={title,options}}},clients:{matchAll:async()=>[]},skipWaiting(){},location:{origin:'https://example.com'}};
 runInNewContext(await readFile('public/sw.js','utf8'),{self,URL,Response});let work;
 handlers.push({data:{json:()=>({body:'Recuerda registrar tus gastos.'})},waitUntil:promise=>{work=promise}});await work;
 assert.equal(displayed.title,'FINANZA');assert.equal(displayed.options.body,'Recuerda registrar tus gastos.');
 const icon=await sharp(`public${displayed.options.icon}`).metadata();assert.equal(icon.width,icon.height);assert.equal(icon.width,192);
});
