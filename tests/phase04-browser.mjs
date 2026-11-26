import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  await page.goto('http://127.0.0.1:3015/',{waitUntil:'networkidle'});
  const box=page.locator('.f04-plan');
  await box.getByLabel('Compromisos pendientes de ejemplo').fill('500000');
  await box.getByLabel('Parte cubierta por reservas').fill('300000');
  await box.getByLabel('Ingreso esperado de ejemplo').fill('1000000');
  const actual=await box.locator('.f04-plan-result strong').innerText();
  await box.getByText('Ver cómo se calcula').click();
  assert.ok(await box.getByText('Ya cubiertos por reservas').isVisible());
  assert.notEqual(await box.getByText(/Proyección con ingreso esperado/).innerText(),actual);
  await mkdir('docs/capturas-fase-04',{recursive:true});
  await box.screenshot({path:'docs/capturas-fase-04/disponible.png'});
  await page.setViewportSize({width:390,height:844});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await box.screenshot({path:'docs/capturas-fase-04/disponible-movil.png'});
  console.log('OK: detalle de disponible, reserva cubierta, proyección y ancho móvil.');
}finally{await browser.close()}
