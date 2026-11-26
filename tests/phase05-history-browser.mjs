// Lectura de datos sintéticos existentes; no registra operaciones.
import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
const e=process.env;
if(e.SUPABASE_DEV_PROJECT_REF!=='nrxzcgdmvyrzhijcygdk'||e.NEXT_PUBLIC_SUPABASE_URL!==`https://${e.SUPABASE_DEV_PROJECT_REF}.supabase.co`)throw Error('Destino incorrecto');
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const p=await browser.newPage({viewport:{width:1280,height:800}});
 await p.goto(`${e.FINANZA_TEST_BASE_URL||'http://127.0.0.1:3000'}/auth`);
 await p.locator('[name=email]').fill(e.FINANZA_TEST_EMAIL_A);await p.locator('[name=password]').fill(e.FINANZA_TEST_PASSWORD_A);
 await p.getByRole('button',{name:'Iniciar sesión',exact:true}).click();await p.waitForURL('**/private',{timeout:20000});
 const nav=p.getByRole('navigation',{name:'Módulos de FINANZA'});await nav.getByRole('button',{name:'Mi dinero',exact:true}).click();
 await p.getByRole('navigation',{name:'Secciones de Mi dinero'}).getByRole('button',{name:'Movimientos',exact:true}).click();
 const history=p.getByRole('region',{name:'Historial financiero'});await history.getByRole('heading',{name:'Movimientos'}).waitFor();
 await history.getByLabel('Buscar concepto').fill('sin-coincidencia-sintetica-839452');await history.getByRole('button',{name:'Buscar',exact:true}).click();
 await history.getByText('No hay movimientos para esta búsqueda.').waitFor();
 await history.getByLabel('Buscar concepto').fill('');await history.getByRole('button',{name:'Buscar',exact:true}).click();
 await history.getByText('Página 1').waitFor();
 const detail=history.getByRole('button',{name:'Ver detalle'}).first();await detail.waitFor({timeout:20000});await detail.click();
 await history.getByRole('button',{name:'Cerrar detalle'}).waitFor();await history.getByText('Cargando detalle…').waitFor({state:'hidden',timeout:20000});
 assert.ok(await history.locator('li small').count()>1);
 await p.setViewportSize({width:390,height:844});assert.ok(await history.isVisible());
 console.log('OK: historial privado, búsqueda, detalle de asientos y navegación móvil. No crea datos.');
}finally{await browser.close()}
