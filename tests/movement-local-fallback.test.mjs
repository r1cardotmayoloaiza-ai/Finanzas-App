import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseSpanishMovements,parseReceiptText} from '../lib/spanish-movement-parser.ts';
test('interpreta varios gastos por separado sin mezclar conceptos',()=>{const p=parseSpanishMovements('Gasté cinco mil en pan y diez mil en leche','expense',[]);assert.deepEqual(p.items?.map(x=>[x.amount,x.description]),[[5000,'Gasto de pan'],[10000,'Gasto de leche']])});
test('conserva las cantidades con separadores y detecta ingresos',()=>{const p=parseSpanishMovements('Recibí 350.000 de salario','income',[]);assert.equal(p.amount,350000);assert.equal(p.kind,'income')});
test('no inventa un valor para movimientos ambiguos',()=>{const p=parseSpanishMovements('gasté 5000 en pan y 10000 en leche y unas papas','expense',[]);assert.equal(p.amount,null)});
test('OCR solo propone un total claro y no confunde subtotal o impuestos',()=>{assert.equal(parseReceiptText('TIENDA\nSUBTOTAL 8.000\nIVA 2.000\nTOTAL A PAGAR $ 10.000','expense').amount,10000);assert.equal(parseReceiptText('SUBTOTAL 8.000\nIVA 2.000','expense').amount,null);assert.equal(parseReceiptText('TOTAL 10.000\nTOTAL 20.000','expense').amount,null)});
