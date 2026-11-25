import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
try { await mkdir('docs/capturas-fase-02-correccion',{recursive:true}); const page=await browser.newPage({viewport:{width:1440,height:900}}); await page.goto('https://finanzas-app-olive-six.vercel.app/auth',{waitUntil:'networkidle'});await page.screenshot({path:'docs/capturas-fase-02-correccion/acceso-antes.png'});await page.goto('https://finanzas-app-olive-six.vercel.app/',{waitUntil:'networkidle'});await page.screenshot({path:'docs/capturas-fase-02-correccion/inicio-antes.png'});console.log('Capturas anteriores guardadas.'); } finally {await browser.close();}
