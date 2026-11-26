// Prueba sintética persistente únicamente en finanza-dev.
import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
const e=process.env;if(e.SUPABASE_DEV_PROJECT_REF!=='nrxzcgdmvyrzhijcygdk'||e.NEXT_PUBLIC_SUPABASE_URL!==`https://${e.SUPABASE_DEV_PROJECT_REF}.supabase.co`)throw Error('Destino incorrecto');
const browser=await chromium.launch({channel:'chrome',headless:true});
try{const p=await browser.newPage();await p.goto(`${e.FINANZA_TEST_BASE_URL||'http://127.0.0.1:3000'}/auth`);await p.locator('[name=email]').fill(e.FINANZA_TEST_EMAIL_A);await p.locator('[name=password]').fill(e.FINANZA_TEST_PASSWORD_A);await p.getByRole('button',{name:'Iniciar sesión',exact:true}).click();await p.waitForURL('**/private');
 await p.getByRole('navigation',{name:'Módulos de FINANZA'}).getByRole('button',{name:'Mi dinero',exact:true}).click();await p.getByRole('navigation',{name:'Secciones de Mi dinero'}).getByRole('button',{name:'Contactos',exact:true}).click();
 const name=`Contacto sintético ${Date.now()}`,obligation=`Obligación sintética ${Date.now()}`;const form=p.locator('#organizar section').first().locator('form');
 await form.locator('[name=record]').selectOption('contact');await form.locator('[name=name]').fill(name);await form.getByRole('button',{name:'Crear registro'}).click();await p.getByText('Registro creado.').waitFor();
 const card=p.getByRole('region',{name:'Ficha de contactos'});console.log('Ficha visible:',await card.count(),'selects:',await card.locator('select').count());await card.locator('select').selectOption({label:name});await card.getByRole('heading',{name,exact:true}).waitFor();
 await form.locator('[name=record]').selectOption('obligation');await form.locator('[name=name]').fill(obligation);await form.locator('[name=subtype]').selectOption('receivable');await form.locator('[name=contact]').selectOption({label:name});await form.getByRole('button',{name:'Crear registro'}).click();await card.getByText(obligation,{exact:false}).waitFor();
 await p.reload();await p.getByRole('navigation',{name:'Módulos de FINANZA'}).getByRole('button',{name:'Mi dinero',exact:true}).click();await p.getByRole('navigation',{name:'Secciones de Mi dinero'}).getByRole('button',{name:'Contactos',exact:true}).click();await card.locator('select').selectOption({label:name});await card.getByText(obligation,{exact:false}).waitFor();assert.ok(await card.getByText(obligation,{exact:false}).isVisible());
 console.log('OK: contacto, obligación vinculada y persistencia tras recarga. Datos sintéticos conservados.');
}finally{await browser.close()}
