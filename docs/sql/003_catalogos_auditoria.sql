-- Desarrollo: cuentas personales únicamente; compartir espacios requiere una migración posterior.
begin;
create table finanza_core.audit_events (
 id bigint generated always as identity primary key, workspace_id uuid not null, owner_id uuid not null,
 operation_id uuid not null, event_type text not null check(event_type='operation_created'), created_at timestamptz not null default now(),
 foreign key(operation_id,workspace_id,owner_id) references finanza_core.operations(id,workspace_id,owner_id) on delete restrict
);
alter table finanza_core.audit_events enable row level security;
create policy audit_read on finanza_core.audit_events for select to authenticated using(owner_id=auth.uid());
revoke all on finanza_core.audit_events from public, anon, authenticated;
grant select on finanza_core.audit_events to authenticated;

create function finanza_core.audit_operation() returns trigger language plpgsql set search_path=pg_catalog,finanza_core,pg_temp as $$
begin insert into finanza_core.audit_events(workspace_id,owner_id,operation_id,event_type) values(new.workspace_id,new.owner_id,new.id,'operation_created'); return new; end $$;
revoke all on function finanza_core.audit_operation() from public, anon, authenticated;
create trigger audit_operation_insert after insert on finanza_core.operations for each row execute function finanza_core.audit_operation();

create function finanza_core.save_profile(p_name text) returns void language plpgsql security definer set search_path=pg_catalog,finanza_core,auth,pg_temp as $$
declare u uuid:=auth.uid(); begin if u is null then raise exception 'No autorizado' using errcode='42501'; end if; insert into finanza_core.profiles(id,display_name) values(u,p_name) on conflict(id) do update set display_name=excluded.display_name; end $$;
create function finanza_core.create_category(p_workspace uuid,p_name text,p_kind text) returns uuid language plpgsql security definer set search_path=pg_catalog,finanza_core,auth,pg_temp as $$
declare u uuid:=auth.uid(); result uuid; begin if u is null or not exists(select 1 from finanza_core.workspaces where id=p_workspace and owner_id=u) then raise exception 'No autorizado' using errcode='42501'; end if; insert into finanza_core.categories(workspace_id,owner_id,name,kind) values(p_workspace,u,p_name,p_kind) returning id into result; return result; end $$;
create function finanza_core.create_contact(p_workspace uuid,p_name text) returns uuid language plpgsql security definer set search_path=pg_catalog,finanza_core,auth,pg_temp as $$
declare u uuid:=auth.uid(); result uuid; begin if u is null or not exists(select 1 from finanza_core.workspaces where id=p_workspace and owner_id=u) then raise exception 'No autorizado' using errcode='42501'; end if; insert into finanza_core.contacts(workspace_id,owner_id,name) values(p_workspace,u,p_name) returning id into result; return result; end $$;
revoke all on function finanza_core.save_profile(text), finanza_core.create_category(uuid,text,text), finanza_core.create_contact(uuid,text) from public,anon,authenticated;
grant execute on function finanza_core.create_workspace(text), finanza_core.create_account(uuid,text,text), finanza_core.create_obligation(uuid,text,text,uuid), finanza_core.post_operation(uuid,uuid,text,uuid,bigint,date,text,uuid,uuid,bigint,uuid), finanza_core.save_profile(text), finanza_core.create_category(uuid,text,text), finanza_core.create_contact(uuid,text) to authenticated;
commit;
