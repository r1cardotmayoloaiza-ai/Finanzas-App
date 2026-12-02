import {test} from 'node:test';import assert from 'node:assert/strict';import {MAX_DOCUMENT_BYTES,validateDocument} from '../lib/document-validation.mjs';
test('acepta firmas PNG, JPEG y PDF con tipo declarado coincidente',()=>{
 const png=Uint8Array.from([137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82,...new Array(17).fill(0)]);
 assert.deepEqual(validateDocument(png,'image/png'),{type:'image/png',size:33});
 assert.equal(validateDocument(Uint8Array.from([255,216,255,255,217]),'image/jpeg').type,'image/jpeg');
 assert.equal(validateDocument(Uint8Array.from([37,80,68,70,45,37,37,69,79,70]),'application/pdf').type,'application/pdf');
});
test('rechaza archivos vacíos, sobredimensionados, desconocidos o con tipos falsos',()=>{
 assert.throws(()=>validateDocument(new Uint8Array(),'image/png'));
 assert.throws(()=>validateDocument(new Uint8Array(MAX_DOCUMENT_BYTES+1),'application/pdf'));
 assert.throws(()=>validateDocument(Uint8Array.from([0,0,0,0]),'image/jpeg'));
 assert.throws(()=>validateDocument(Uint8Array.from([37,80,68,70,45,37,37,69,79,70]),'image/png'));
 assert.throws(()=>validateDocument(Uint8Array.from([137,80,78,71,13,10,26,10]),'image/png'));
});
