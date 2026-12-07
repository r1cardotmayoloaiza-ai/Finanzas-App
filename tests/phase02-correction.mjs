import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
try {
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 for(const [url,name] of [['/auth','acceso'],['/','inicio']]) { await page.goto('http://127.0.0.1:3012'+url,{waitUntil:'networkidle'}); await page.screenshot({path:`docs/capturas-fase-02-correccion/${name}-despues-escritorio.png`}); }
 await page.goto('http://127.0.0.1:3012/auth');
 await page.getByRole('button',{name:'Mostrar contraseña'}).click(); assert.equal(await page.locator('[name=password]').getAttribute('type'),'text');
 await page.getByRole('button',{name:'Crear cuenta'}).click(); assert.ok(await page.getByRole('heading',{name:'Comienza a tu manera.'}).isVisible());
 await page.getByRole('button',{name:'Iniciar sesión'}).click(); await page.getByRole('button',{name:'¿Olvidaste tu contraseña?'}).click(); assert.ok(await page.getByRole('heading',{name:'Recupera tu acceso.'}).isVisible());
 for(const [url,name] of [['/auth','acceso'],['/','inicio']]) { await page.setViewportSize({width:390,height:844}); await page.goto('http://127.0.0.1:3012'+url,{waitUntil:'networkidle'}); assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`Desbordamiento en ${url}`); await page.screenshot({path:`docs/capturas-fase-02-correccion/${name}-despues-movil.png`}); }
 await page.getByRole('navigation',{name:'Navegación móvil'}).getByRole('button',{name:'Registrar movimiento'}).click(); assert.ok(await page.getByText('Registrar movimiento').first().isVisible());
 console.log('Correcto: formularios, mostrar contraseña, navegación móvil y capturas escritorio/móvil.');
} finally { await browser.close(); }


