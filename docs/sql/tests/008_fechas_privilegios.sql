-- Solo PostgreSQL aislado con stub Auth y usuarios sintéticos.
set time zone 'America/Bogota';
set role authenticated;
select set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',false);
do $$
declare w uuid; a uuid; card uuid; o uuid; op uuid; card_op uuid; n bigint; today date := (statement_timestamp() at time zone 'America/Bogota')::date;
begin
 w:=finanza_core.create_workspace('Fechas'); a:=finanza_core.create_account(w,'Cuenta','cash'); o:=finanza_core.create_obligation(w,'payable','Obligación');
 op:=finanza_core.post_operation(w,gen_random_uuid(),'loan_received',a,1000,today-2,'Préstamo',null,o);
 perform finanza_core.post_operation(w,gen_random_uuid(),'debt_payment',a,100,today-1,'Abono',null,o,0);
 select count(*) into n from finanza_core.operations where workspace_id=w;
 begin perform finanza_core.post_operation(w,gen_random_uuid(),'income',a,100,today+1,'Futuro'); raise exception 'future accepted'; exception when raise_exception then if sqlerrm='future accepted' then raise; end if; end;
 begin perform finanza_core.post_operation(w,gen_random_uuid(),'reversal',null,null,today-3,'Reversión anterior',null,null,0,op); raise exception 'early reversal accepted'; exception when raise_exception then if sqlerrm='early reversal accepted' then raise; end if; end;
 begin perform finanza_core.post_operation(w,gen_random_uuid(),'debt_payment',a,50,today-2,'Abono retroactivo',null,o,0); raise exception 'backdated debt accepted'; exception when raise_exception then if sqlerrm='backdated debt accepted' then raise; end if; end;
 begin perform finanza_core.post_operation(w,gen_random_uuid(),'reversal',null,null,today-2,'Reversión retroactiva',null,null,0,op); raise exception 'backdated reversal accepted'; exception when raise_exception then if sqlerrm='backdated reversal accepted' then raise; end if; end;
 if (select count(*) from finanza_core.operations where workspace_id=w)<>n then raise exception 'failed request changed operation count'; end if;
 if (select sum(principal_cop) from finanza_core.obligation_entries where obligation_id=o)<>900 then raise exception 'failed request changed obligation'; end if;
 card:=finanza_core.create_account(w,'Tarjeta','credit_card');
 card_op:=finanza_core.post_operation(w,gen_random_uuid(),'card_purchase',card,1000,today-2,'Compra');
 perform finanza_core.post_operation(w,gen_random_uuid(),'card_payment',a,100,today-1,'Pago tarjeta',card);
 begin perform finanza_core.post_operation(w,gen_random_uuid(),'card_purchase',card,50,today-2,'Compra retroactiva'); raise exception 'backdated card purchase accepted'; exception when raise_exception then if sqlerrm='backdated card purchase accepted' then raise; end if; end;
 begin perform finanza_core.post_operation(w,gen_random_uuid(),'reversal',null,null,today-2,'Reversión tarjeta',null,null,0,card_op); raise exception 'backdated card reversal accepted'; exception when raise_exception then if sqlerrm='backdated card reversal accepted' then raise; end if; end;
 if has_schema_privilege('anon','finanza_core','USAGE') or has_schema_privilege('authenticated','finanza_core','CREATE') then raise exception 'schema permissions unsafe'; end if;
 if exists(select 1 from pg_proc p join pg_namespace ns on ns.oid=p.pronamespace where ns.nspname='finanza_core' and has_function_privilege('anon',p.oid,'EXECUTE')) then raise exception 'anonymous function execution allowed'; end if;
 if exists(select 1 from pg_proc p join pg_namespace ns on ns.oid=p.pronamespace where ns.nspname='finanza_core' and p.prosecdef and not ('search_path=pg_catalog, finanza_core, auth, pg_temp'=any(p.proconfig))) then raise exception 'unsafe definer search path'; end if;
end $$;
reset role;
