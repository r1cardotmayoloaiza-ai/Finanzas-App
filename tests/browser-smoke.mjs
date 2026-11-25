// Ejecutar solo contra el servidor local y finanza-dev con usuarios sintéticos.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const e=process.env;
if(e.SUPABASE_DEV_PROJECT_REF!=='nrxzcgdmvyrzhijcygdk'||e.NEXT_PUBLIC_SUPABASE_URL!==`https://${e.SUPABASE_DEV_PROJECT_REF}.supabase.co`) throw new Error('Destino distinto de finanza-dev.');
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
const contexts=[];
let stage='inicio';
let activePage;
const accountResponses=[];
try {
  async function openAs(label) { const ctx=await browser.newContext({acceptDownloads:true});contexts.push(ctx);const p=await ctx.newPage();await p.goto('http://127.0.0.1:3000/auth');await p.locator('input[name=email]').fill(e[`FINANZA_TEST_EMAIL_${label}`]);await p.locator('input[name=password]').fill(e[`FINANZA_TEST_PASSWORD_${label}`]);await p.getByRole('button',{name:'Iniciar sesión'}).click();await p.waitForURL('**/private',{timeout:20000});await p.getByRole('heading',{name:'Tu dinero, más claro.'}).waitFor();return p; }
  stage='acceso A'; const a=await openAs('A');activePage=a;a.on('response',r=>{if(r.url().includes('/rpc/create_account'))accountResponses.push(r.status())});const unique=`Prueba sintética ${randomUUID().slice(0,8)}`;
  stage='campo de cuenta'; await a.getByRole('heading',{name:'Mis cuentas'}).waitFor({timeout:20000});const accountSection=a.locator('section').filter({has:a.getByRole('heading',{name:'Mis cuentas'})});await accountSection.locator('input[name=name]').fill(unique);stage='botón de cuenta';await accountSection.getByRole('button',{name:'Crear cuenta',exact:true}).click();stage='ver cuenta creada';await a.locator('.fin-account-list').getByText(unique,{exact:true}).waitFor({timeout:20000});
  stage='recarga'; await a.reload();await a.locator('.fin-account-list').getByText(unique,{exact:true}).waitFor({timeout:20000});
  stage='segundo contexto A'; const a2=await openAs('A');await a2.locator('.fin-account-list').getByText(unique,{exact:true}).waitFor({timeout:20000});
  stage='aislamiento B'; const b=await openAs('B');await b.getByRole('heading',{name:'Mis cuentas'}).waitFor({timeout:20000});assert.equal(await b.getByText(unique,{exact:false}).count(),0);
  stage='PDF demo'; const demoCtx=await browser.newContext({acceptDownloads:true});contexts.push(demoCtx);const demo=await demoCtx.newPage();await demo.goto('http://127.0.0.1:3000');await demo.getByRole('button',{name:'Informes'}).click();const [download]=await Promise.all([demo.waitForEvent('download'),demo.getByRole('button',{name:'Descargar PDF'}).click()]);assert.match(download.suggestedFilename(),/\.pdf$/i);const stream=await download.createReadStream();let head='';for await(const chunk of stream){head+=chunk.toString('latin1');if(head.length>8)break;}assert.ok(head.startsWith('%PDF-'));
  const mobile=await browser.newContext({viewport:{width:390,height:844}});contexts.push(mobile);const m=await mobile.newPage();await m.goto('http://127.0.0.1:3000/auth');assert.ok(await m.getByRole('button',{name:'Iniciar sesión'}).isVisible());
  console.log('Correcto: acceso, creación de cuenta sintética, recarga, segundo contexto, separación visible, descarga PDF de demostración y acceso móvil.');
} catch (error) { const state=activePage?await activePage.evaluate(()=>({url:location.pathname,cargando:document.body.innerText.includes('Preparando tu espacio'),errorCuenta:document.body.innerText.includes('No fue posible crear la cuenta'),errorCarga:document.body.innerText.includes('No fue posible cargar'),errorSaldo:document.body.innerText.includes('No fue posible calcular'),inputCuenta:!!document.querySelector('input[name=name]'),crearEspacio:document.body.innerText.includes('Crear mi espacio'), cuentas:document.querySelectorAll('.fin-account-list li').length})).catch(()=>null):null;console.error(`Falló la comprobación de navegador en: ${stage} (${error?.name || 'Error'}). Estado: ${JSON.stringify(state)}; respuestas de creación: ${JSON.stringify(accountResponses)}`);process.exitCode=1; }
finally {for(const ctx of contexts)await ctx.close();await browser.close();}
