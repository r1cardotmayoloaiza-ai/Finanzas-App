-- Pruebas de datos sintéticos; PostgreSQL aislado con stub Auth.
set role authenticated;
select set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',false);
do $$
declare w uuid; w2 uuid; wb uuid; a uuid; a2 uuid; ab uuid; card uuid; ob uuid; op uuid; before_count bigint;
begin
 w:=finanza_core.create_workspace('Pruebas A'); w2:=finanza_core.create_workspace('Otro espacio A');
 a:=finanza_core.create_account(w,'Caja','cash'); a2:=finanza_core.create_account(w2,'Otra caja','cash'); card:=finanza_core.create_account(w,'Tarjeta','credit_card');
 perform finanza_core.save_profile('Usuario sintético'); perform finanza_core.create_category(w,'Compras','expense'); perform finanza_core.create_contact(w,'Contacto sintético');
 begin insert into finanza_core.entries(operation_id,account_id,workspace_id,owner_id,amount_cop) values(gen_random_uuid(),a,w,auth.uid(),100); raise exception 'direct write allowed'; exception when insufficient_privilege then null; end;
 begin perform finanza_core.post_operation(w,gen_random_uuid(),'income',a,0,current_date,'Inválido'); raise exception 'zero allowed'; exception when raise_exception then if sqlerrm='zero allowed' then raise; end if; end;
 begin perform finanza_core.post_operation(w,gen_random_uuid(),'transfer',a,100,current_date,'Cruce',a2); raise exception 'cross workspace allowed'; exception when raise_exception then if sqlerrm='cross workspace allowed' then raise; end if; end;
 select count(*) into before_count from finanza_core.operations where workspace_id=w;
 ob:=finanza_core.create_obligation(w,'payable','Deuda');
 perform finanza_core.post_operation(w,gen_random_uuid(),'loan_received',a,8000000,current_date,'Crédito',null,ob);
 begin perform finanza_core.post_operation(w,gen_random_uuid(),'debt_payment',a,9000000,current_date,'Exceso',null,ob,0); raise exception 'overpayment allowed'; exception when raise_exception then if sqlerrm='overpayment allowed' then raise; end if; end;
 if (select count(*) from finanza_core.operations where workspace_id=w)<>before_count+1 then raise exception 'failed operation persisted'; end if;
 op:=finanza_core.post_operation(w,gen_random_uuid(),'card_purchase',card,200000,current_date,'Compra');
 perform finanza_core.post_operation(w,gen_random_uuid(),'card_payment',a,100000,current_date,'Pago',card);
 if (select sum(amount_cop) from finanza_core.entries where account_id=card)<>-100000 then raise exception 'card balance incorrect'; end if;
 begin perform finanza_core.post_operation(w,gen_random_uuid(),'reversal',null,null,current_date,'Reversión',null,null,0,op); raise exception 'invalid card reversal allowed'; exception when raise_exception then if sqlerrm='invalid card reversal allowed' then raise; end if; end;
 perform set_config('request.jwt.claim.sub','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',false);
 wb:=finanza_core.create_workspace('Pruebas B'); ab:=finanza_core.create_account(wb,'Cuenta B','bank');
 perform set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',false);
 begin perform finanza_core.post_operation(w,gen_random_uuid(),'transfer',a,100,current_date,'Otro propietario',ab); raise exception 'cross owner allowed'; exception when raise_exception then if sqlerrm='cross owner allowed' then raise; end if; end;
 if has_table_privilege('authenticated','finanza_core.operations','INSERT') or has_function_privilege('anon','finanza_core.post_operation(uuid,uuid,text,uuid,bigint,date,text,uuid,uuid,bigint,uuid)','EXECUTE') then raise exception 'unsafe privileges'; end if;
 perform set_config('request.jwt.claim.sub','',false);
 begin perform finanza_core.create_workspace('Invitado'); raise exception 'anonymous allowed'; exception when insufficient_privilege then null; end;
end $$;
reset role;
