-- SOLO finanza-dev y usuarios sintéticos existentes; no usar en producción.
-- Sustituir ambos UUID de abajo por IDs de usuarios de prueba antes de ejecutar.
-- Requiere SQL Editor con rol capaz de SET ROLE authenticated; toda escritura se revierte.
begin;
select set_config('finanza.test_a','REEMPLAZAR_UUID_USUARIO_A',true);
select set_config('finanza.test_b','REEMPLAZAR_UUID_USUARIO_B',true);
create temporary table finanza_test_ids(w uuid, a uuid) on commit drop;
grant all on finanza_test_ids to authenticated;
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('finanza.test_a'),true);
insert into finanza_test_ids select w,finanza_core.create_account(w,'Caja sintética','cash') from (select finanza_core.create_workspace('Prueba temporal A') w) t;
select set_config('request.jwt.claim.sub',current_setting('finanza.test_b'),true);
do $$ declare x uuid; begin
 if current_setting('finanza.test_a')=current_setting('finanza.test_b') then raise exception 'Los usuarios de prueba deben ser distintos'; end if;
 select a into x from finanza_test_ids;
 if exists(select 1 from finanza_core.accounts where id=x) then raise exception 'Fallo RLS: lectura cruzada'; end if;
 begin perform finanza_core.create_account((select w from finanza_test_ids),'Acceso indebido','cash'); raise exception 'Fallo autorización: escritura cruzada'; exception when insufficient_privilege then null; end;
end $$;
rollback;
