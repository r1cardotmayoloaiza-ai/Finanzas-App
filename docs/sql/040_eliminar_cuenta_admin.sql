-- Eliminación transaccional de una cuenta y sus datos del esquema FINANZA.
-- No borra objetos de Storage mediante SQL: si existen, se detiene sin borrar nada.
create or replace function finanza_core.admin_delete_account(p_user uuid, p_email text)
returns void language plpgsql security definer set search_path='' as $$
declare t record; changed integer; progress integer; remaining boolean; actual_email text; storage_count bigint;
begin
 if finanza_core.is_subscription_admin() is not true then raise exception 'Acceso denegado' using errcode='42501'; end if;
 if p_user is null or p_user=auth.uid() or exists(select 1 from finanza_core.subscription_admins where user_id=p_user) then raise exception 'No se puede eliminar una cuenta administradora'; end if;
 select email into actual_email from auth.users where id=p_user for update;
 if actual_email is null or p_email is null or lower(btrim(p_email))<>lower(actual_email) then raise exception 'El correo de confirmación no coincide'; end if;
 if to_regclass('storage.objects') is not null then
  execute 'select count(*) from storage.objects where owner_id = $1' into storage_count using p_user::text;
  if storage_count>0 then raise exception 'La cuenta tiene archivos en Storage. Deben gestionarse antes de eliminarla.'; end if;
 end if;
 -- Algunas operaciones se refieren a otras operaciones; primero se intenta retirar las reversas.
 for i in 1..100 loop
  progress:=0;
  for t in
   select c.relname, case when exists(select 1 from pg_catalog.pg_attribute a where a.attrelid=c.oid and a.attname='owner_id' and a.atttypid='uuid'::regtype and a.attnum>0 and not a.attisdropped) then 'owner_id' else 'user_id' end as owner_column
   from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid=c.relnamespace
   where n.nspname='finanza_core' and c.relkind='r' and c.relname not in ('subscription_admins','profiles')
    and exists(select 1 from pg_catalog.pg_attribute a where a.attrelid=c.oid and a.attname in ('owner_id','user_id') and a.atttypid='uuid'::regtype and a.attnum>0 and not a.attisdropped)
  loop
   if t.relname='operations' then
    begin
     execute 'delete from finanza_core.operations where owner_id=$1 and reverses_id is not null' using p_user;
     get diagnostics changed = row_count; progress:=progress+changed;
    exception when foreign_key_violation or restrict_violation then null; end;
   end if;
   begin
    execute format('delete from finanza_core.%I where %I=$1',t.relname,t.owner_column) using p_user;
    get diagnostics changed = row_count; progress:=progress+changed;
   exception when foreign_key_violation or restrict_violation then null; end;
  end loop;
  exit when progress=0;
 end loop;
 for t in
  select c.relname, case when exists(select 1 from pg_catalog.pg_attribute a where a.attrelid=c.oid and a.attname='owner_id' and a.atttypid='uuid'::regtype and a.attnum>0 and not a.attisdropped) then 'owner_id' else 'user_id' end as owner_column
  from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid=c.relnamespace
  where n.nspname='finanza_core' and c.relkind='r' and c.relname not in ('subscription_admins','profiles')
   and exists(select 1 from pg_catalog.pg_attribute a where a.attrelid=c.oid and a.attname in ('owner_id','user_id') and a.atttypid='uuid'::regtype and a.attnum>0 and not a.attisdropped)
 loop
  execute format('select exists(select 1 from finanza_core.%I where %I=$1)',t.relname,t.owner_column) into remaining using p_user;
  if remaining then raise exception 'No se pudo eliminar toda la información. Ningún dato fue eliminado.'; end if;
 end loop;
 delete from finanza_core.profiles where id=p_user;
 delete from auth.users where id=p_user;
 if not found then raise exception 'La cuenta no existe'; end if;
end $$;
revoke all on function finanza_core.admin_delete_account(uuid,text) from public,anon;
grant execute on function finanza_core.admin_delete_account(uuid,text) to authenticated;

