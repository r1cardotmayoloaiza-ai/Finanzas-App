import {chromium,expect} from '@playwright/test';
const e=process.env;
if(e.SUPABASE_DEV_PROJECT_REF!=='nrxzcgdmvyrzhijcygdk'||e.NEXT_PUBLIC_SUPABASE_URL!==`https://${e.SUPABASE_DEV_PROJECT_REF}.supabase.co`)throw Error('Destino incorrecto');
const b=await chromium.launch({channel:'chrome',headless:true});
try{
 const p=await b.newPage();await p.goto('http://127.0.0.1:3016/auth');
 await p.locator('[name=email]').fill(e.FINANZA_TEST_EMAIL_A);await p.locator('[name=password]').fill(e.FINANZA_TEST_PASSWORD_A);
 await p.getByRole('button',{name:'Iniciar sesión',exact:true}).click();await p.waitForURL('**/private',{timeout:20000});
 const later=p.getByRole('button',{name:'Continuar después'});await later.waitFor({state:'visible',timeout:5000}).catch(()=>{});if(await later.isVisible()){await later.click();await later.waitFor({state:'hidden',timeout:20000})}
 await p.getByRole('navigation',{name:'Módulos de FINANZA'}).getByRole('button',{name:'Organización financiera'}).click();
 await p.getByRole('navigation',{name:'Secciones de Organización financiera'}).getByRole('button',{name:'Deudas y préstamos'}).click();
 const view=p.getByRole('region',{name:'Deudas y préstamos'});await view.getByText('OBLIGACIONES · DATOS PRIVADOS').waitFor({timeout:20000});
 const row=view.getByRole('button',{name:/Capital pendiente/}).first();
 if(!await row.count()){console.log('SIN DATOS: el usuario de prueba no tiene obligaciones con saldo en el espacio visible.');process.exitCode=2}else{
  await row.click();const label=await row.locator('b').innerText();
  await view.getByRole('button',{name:/Registrar abono|Registrar cobro/}).click();
  const form=p.locator('#formulario-operacion');const obligation=form.locator('select[name=obligation]');
  await expect(obligation).not.toHaveValue('');await expect(obligation.locator('option:checked')).toHaveText(label);
  console.log('OK: la ficha abre el formulario con su obligación seleccionada; no se registró ningún movimiento.');
 }
 await p.getByRole('button',{name:'Salir',exact:true}).click();await p.waitForURL('**/auth**');
}finally{await b.close()}
