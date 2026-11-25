-- Datos sintéticos; ejecutar únicamente en base temporal.
insert into auth.users(id) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb') on conflict do nothing;
set role authenticated;
select set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',false);
do $$
declare w uuid; a uuid; b uuid; t uuid; t2 uuid; o uuid; r uuid; total numeric;
begin
 w:=finanza_core.create_workspace('Sintético A');
 a:=finanza_core.create_account(w,'Nequi','wallet'); b:=finanza_core.create_account(w,'Banco','bank');
 perform finanza_core.post_operation(w,'00000000-0000-4000-8000-000000000001','opening',a,500000,current_date,'Saldo inicial');
 perform finanza_core.post_operation(w,'00000000-0000-4000-8000-000000000002','opening',b,1000000,current_date,'Saldo inicial');
 t:=finanza_core.post_operation(w,'00000000-0000-4000-8000-000000000003','transfer',a,200000,current_date,'Traslado',b);
 t2:=finanza_core.post_operation(w,'00000000-0000-4000-8000-000000000003','transfer',a,200000,current_date,'Traslado',b);
 if t<>t2 then raise exception 'Idempotencia incorrecta'; end if;
 select sum(amount_cop) into total from finanza_core.entries where account_id=a;
 if total<>300000 then raise exception 'Saldo origen incorrecto'; end if;
 select sum(amount_cop) into total from finanza_core.entries where account_id=b;
 if total<>1200000 then raise exception 'Saldo destino incorrecto'; end if;
 r:=finanza_core.post_operation(w,'00000000-0000-4000-8000-000000000004','reversal',null,null,current_date,'Reversión',null,null,0,t);
 select sum(amount_cop) into total from finanza_core.entries where account_id=a;
 if total<>500000 then raise exception 'Reversión incorrecta'; end if;
 o:=finanza_core.create_obligation(w,'payable','Préstamo');
 perform finanza_core.post_operation(w,'00000000-0000-4000-8000-000000000005','loan_received',a,8000000,current_date,'Préstamo',null,o);
 perform finanza_core.post_operation(w,'00000000-0000-4000-8000-000000000006','debt_payment',a,500000,current_date,'Abono',null,o,100000);
 select sum(principal_cop) into total from finanza_core.obligation_entries where obligation_id=o;
 if total<>7600000 then raise exception 'Capital pendiente incorrecto'; end if;
 begin perform finanza_core.post_operation(w,'00000000-0000-4000-8000-000000000003','transfer',a,1,current_date,'Otra solicitud',b); raise exception 'Se aceptó clave duplicada con distinto contenido'; exception when raise_exception then if sqlerrm='Se aceptó clave duplicada con distinto contenido' then raise; end if; end;
 perform set_config('request.jwt.claim.sub','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',false);
 if exists(select 1 from finanza_core.accounts where id=a) then raise exception 'RLS permitió lectura cruzada'; end if;
 begin perform finanza_core.create_account(w,'Intrusión','cash'); raise exception 'Se permitió escritura cruzada'; exception when insufficient_privilege then null; end;
end $$;
reset role;
