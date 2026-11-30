import {chromium} from '@playwright/test';
const e=process.env;
if(e.SUPABASE_DEV_PROJECT_REF!=='nrxzcgdmvyrzhijcygdk'||e.NEXT_PUBLIC_SUPABASE_URL!==`https://${e.SUPABASE_DEV_PROJECT_REF}.supabase.co`)throw Error('Destino incorrecto');
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const p=await browser.newPage();await p.goto('http://127.0.0.1:3016/auth');await p.locator('[name=email]').fill(e.FINANZA_TEST_EMAIL_A);await p.locator('[name=password]').fill(e.FINANZA_TEST_PASSWORD_A);await p.getByRole('button',{name:'Iniciar sesión',exact:true}).click();await p.waitForURL('**/private',{timeout:20000});
 const later=p.getByRole('button',{name:'Continuar después'});await later.waitFor({state:'visible',timeout:5000}).catch(()=>{});if(await later.isVisible()){await later.click();await later.waitFor({state:'hidden',timeout:20000})}
 await p.getByRole('navigation',{name:'Módulos de FINANZA'}).getByRole('button',{name:'Mi dinero',exact:true}).click();await p.getByRole('navigation',{name:'Secciones de Mi dinero'}).getByRole('button',{name:'Contactos',exact:true}).click();
 await p.getByText('El registro de obligaciones anteriores aún no está habilitado en este entorno.').waitFor({timeout:20000});
 await p.getByRole('button',{name:'Salir',exact:true}).click();await p.waitForURL('**/auth**',{timeout:20000});console.log('OK: formulario privado bloqueado cuando 010 no está disponible; inicio y cierre de sesión.');
}finally{await browser.close()}
