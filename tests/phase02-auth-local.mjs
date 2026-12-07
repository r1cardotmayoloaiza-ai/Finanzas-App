import { chromium } from 'playwright';
const e=process.env;
if(e.SUPABASE_DEV_PROJECT_REF!=='nrxzcgdmvyrzhijcygdk'||e.NEXT_PUBLIC_SUPABASE_URL!==`https://${e.SUPABASE_DEV_PROJECT_REF}.supabase.co`||!e.FINANZA_TEST_EMAIL_A||!e.FINANZA_TEST_PASSWORD_A) throw new Error('Configuración de prueba incompleta o destino incorrecto.');
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
try {const page=await browser.newPage();await page.goto((e.FINANZA_TEST_URL || 'http://127.0.0.1:3012') + '/auth');await page.locator('[name=email]').fill(e.FINANZA_TEST_EMAIL_A);await page.locator('[name=password]').fill(e.FINANZA_TEST_PASSWORD_A);await page.getByRole('button',{name:'Iniciar sesión',exact:true}).click();await page.waitForURL('**/private',{timeout:20000});console.log('Acceso sintético y redirección a la vista privada verificados.');} finally {await browser.close();}
