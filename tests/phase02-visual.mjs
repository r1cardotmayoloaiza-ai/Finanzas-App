// Prueba exclusivamente visual con un usuario sintético de finanza-dev.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
const e=process.env;
if(e.SUPABASE_DEV_PROJECT_REF!=='nrxzcgdmvyrzhijcygdk'||e.NEXT_PUBLIC_SUPABASE_URL!==`https://${e.SUPABASE_DEV_PROJECT_REF}.supabase.co`) throw new Error('Destino distinto de finanza-dev.');
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
try {
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 await page.goto('http://127.0.0.1:3000/auth');
 await page.locator('[name=email]').fill(e.FINANZA_TEST_EMAIL_A);await page.locator('[name=password]').fill(e.FINANZA_TEST_PASSWORD_A);await page.getByRole('button',{name:'Iniciar sesión'}).click();
 await page.waitForURL('**/private',{timeout:20000});await page.getByRole('heading',{name:'Mis cuentas'}).waitFor({timeout:20000});
 await mkdir('docs/capturas-fase-02',{recursive:true});
 await page.screenshot({path:'docs/capturas-fase-02/privada-escritorio.png'});
 await page.getByRole('button',{name:'Ocultar valores'}).click();assert.equal(await page.locator('.fin-hide-values').count(),1);await page.getByRole('button',{name:'Mostrar valores'}).click();
 await page.getByLabel('Apariencia').selectOption('dark');assert.equal(await page.locator('[data-theme=dark]').count(),1);await page.screenshot({path:'docs/capturas-fase-02/privada-oscura.png'});await page.getByLabel('Apariencia').selectOption('light');
 await page.getByRole('button',{name:/Modo sencillo/}).click();assert.equal(await page.locator('.fin-simple').count(),1);await page.getByRole('button',{name:/Modo sencillo/}).click();
 for(const width of [320,390,768,1024,1440]){await page.setViewportSize({width,height:900});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`Desbordamiento en ${width}px`);}
 await page.setViewportSize({width:390,height:844});assert.ok(await page.getByRole('navigation',{name:'Accesos principales'}).isVisible());await page.getByRole('button',{name:'Más',exact:true}).click();assert.equal(await page.getByRole('button',{name:'Más',exact:true}).getAttribute('aria-expanded'),'true');await page.getByRole('button',{name:'Cerrar menú',exact:true}).last().click();assert.equal(await page.locator('.fin-sidebar.is-open').count(),0);await page.getByRole('button',{name:'Registrar',exact:true}).click();assert.ok(await page.getByText('¿Qué quieres registrar?').isVisible());await page.getByRole('link',{name:/Ingreso/}).click();assert.equal(await page.locator('#registrar select[name=kind]').inputValue(),'income');await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:'docs/capturas-fase-02/privada-movil.png',animations:'disabled'});
 console.log('Correcto: acceso privado, preferencias, ocultar valores, menú móvil y anchuras 320–1440.');
} finally { await browser.close(); }
