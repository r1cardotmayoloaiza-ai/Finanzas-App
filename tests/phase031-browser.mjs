import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';

const profiles=[['Estudiante','estudiante'],['Empleado','empleado'],['Pensionado','pensionado'],['Trabajador independiente','independiente'],['Emprendedor','emprendedor'],['Comerciante','comerciante'],['Empresario','empresario'],['Finanzas personales','personal']];
const browser=await chromium.launch({channel:'chrome',headless:true});
try {
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  await page.goto('http://127.0.0.1:3015/',{waitUntil:'networkidle'});
  const before=await page.locator('.demo-movements').innerText();
  await mkdir('docs/capturas-fase-03-1',{recursive:true});
  const headings=new Set();
  for(const [name,slug] of profiles){
    await page.getByLabel('Perfil de demostración').selectOption({label:name});
    const title=await page.locator('.profile-experience h2').innerText();
    headings.add(title);
    assert.equal(await page.locator('.demo-movements').innerText(),before,`Los movimientos cambiaron con ${name}`);
    await page.screenshot({path:`docs/capturas-fase-03-1/${slug}.png`});
  }
  assert.equal(headings.size,8,'Cada perfil tiene una experiencia identificable');
  await page.getByRole('navigation',{name:'Módulos de FINANZA'}).getByRole('button',{name:'Mi cuenta',exact:true}).click();
  await page.getByRole('navigation',{name:'Secciones de Mi cuenta'}).getByRole('button',{name:'Mi perfil',exact:true}).click();
  await page.getByRole('radio',{name:'Pensionado',exact:true}).check();
  await page.getByRole('button',{name:'Organización financiera',exact:true}).click();
  const pensionNav=page.getByRole('navigation',{name:'Secciones de Organización financiera'});
  assert.equal(await pensionNav.getByRole('button',{name:'Cuentas por cobrar',exact:true}).isVisible(),false);
  await pensionNav.getByText('Más opciones').click();
  assert.equal(await pensionNav.getByRole('button',{name:'Cuentas por cobrar',exact:true}).isVisible(),true);
  assert.ok(await page.getByText('Revisa tus gastos, presupuestos y próximos compromisos.').isVisible());
  await page.getByRole('button',{name:'Inicio',exact:true}).first().click();
  await page.getByLabel('Perfil de demostración').selectOption({label:'Emprendedor'});
  await page.reload({waitUntil:'networkidle'});
  assert.equal(await page.getByLabel('Perfil de demostración').inputValue(),'Emprendedor');
  await page.getByRole('button',{name:'Mi crecimiento',exact:true}).click();
  const tabs=await page.getByRole('navigation',{name:'Secciones de Mi crecimiento'}).getByRole('button').allTextContents();
  assert.ok(tabs.indexOf('Metas de ventas')<tabs.indexOf('Sueños y metas'));
  await page.setViewportSize({width:390,height:844});
  await page.getByRole('navigation',{name:'Navegación móvil'}).getByRole('button',{name:/Inicio/}).click();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'desbordamiento móvil');
  await page.screenshot({path:'docs/capturas-fase-03-1/movil.png',fullPage:true});
  console.log('OK: ocho perfiles, capturas, navegación, persistencia demo, movimientos y móvil.');
} finally {await browser.close();}
