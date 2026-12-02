-- FINANZA: presupuestos, metas y recordatorios. No elimina ni modifica datos existentes.
-- Ejecutar una sola vez en el proyecto previsto y verificar un respaldo recuperable.
begin;
do $$ begin
 if to_regclass('finanza_core.workspaces') is null or to_regprocedure('auth.uid()') is null then
  raise exception 'Falta la base de FINANZA o auth.uid(); no se instaló nada';
 end if;
 if to_regclass('finanza_core.monthly_budgets') is not null or to_regclass('finanza_core.planning_items') is not null
  or to_regprocedure('finanza_core.set_monthly_budget(uuid,date,bigint)') is not null
  or to_regprocedure('finanza_core.save_planning_item(uuid,uuid,text,text,bigint,bigint,date,boolean)') is not null
  or to_regprocedure('finanza_core.archive_planning_item(uuid,uuid)') is not null then
  raise exception 'Ya existen objetos de estas secciones; no se instaló nada. Revisar antes de continuar';
 end if;
end $$;
-- Candidata: ensayar con datos sintéticos antes de aplicarla. No modifica el libro.
create table finanza_core.monthly_budgets (
 workspace_id uuid not null, owner_id uuid not null,
 month date not null check (extract(day from month)=1),
 amount_cop bigint not null check (amount_cop between 1 and 9000000000000),
 updated_at timestamptz not null default now(),
 primary key(workspace_id,owner_id,month),
 foreign key(workspace_id,owner_id) references finanza_core.workspaces(id,owner_id) on delete restrict
);
alter table finanza_core.monthly_budgets enable row level security;
create policy monthly_budgets_read on finanza_core.monthly_budgets for select to authenticated using(owner_id=auth.uid());
revoke all on finanza_core.monthly_budgets from public,anon,authenticated;
grant select on finanza_core.monthly_budgets to authenticated;

create function finanza_core.set_monthly_budget(p_workspace uuid,p_month date,p_amount bigint) returns void
language plpgsql security definer set search_path=pg_catalog,finanza_core,auth,pg_temp as $$
declare u uuid:=auth.uid();
begin
 if u is null or not exists(select 1 from finanza_core.workspaces where id=p_workspace and owner_id=u) then
  raise exception 'No autorizado' using errcode='42501';
 end if;
 if p_month is null or extract(day from p_month)<>1 or p_amount is null or p_amount not between 1 and 9000000000000 then
  raise exception 'Datos inválidos' using errcode='22023';
 end if;
 insert into finanza_core.monthly_budgets(workspace_id,owner_id,month,amount_cop)
 values(p_workspace,u,p_month,p_amount)
 on conflict(workspace_id,owner_id,month) do update set amount_cop=excluded.amount_cop,updated_at=now();
end $$;
revoke all on function finanza_core.set_monthly_budget(uuid,date,bigint) from public,anon,authenticated;
grant execute on function finanza_core.set_monthly_budget(uuid,date,bigint) to authenticated;

-- Candidata aditiva: requiere 001. Ensayar y verificar respaldo antes de aplicar.
create table finanza_core.planning_items (
 id uuid primary key, workspace_id uuid not null, owner_id uuid not null,
 kind text not null check(kind in ('goal','reminder')),
 title text not null check(length(btrim(title)) between 1 and 120),
 target_cop bigint, progress_cop bigint, due_on date,
 completed boolean not null default false, archived boolean not null default false,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 foreign key(workspace_id,owner_id) references finanza_core.workspaces(id,owner_id) on delete restrict,
 check((kind='goal' and target_cop between 1 and 9000000000000 and progress_cop between 0 and 9000000000000) or
       (kind='reminder' and target_cop is null and progress_cop is null and due_on is not null))
);
alter table finanza_core.planning_items enable row level security;
create policy planning_read on finanza_core.planning_items for select to authenticated using(owner_id=auth.uid());
revoke all on finanza_core.planning_items from public,anon,authenticated;
grant select on finanza_core.planning_items to authenticated;
create index planning_workspace_idx on finanza_core.planning_items(workspace_id,owner_id,kind,archived);

create function finanza_core.save_planning_item(p_id uuid,p_workspace uuid,p_kind text,p_title text,p_target bigint,p_progress bigint,p_due date,p_completed boolean) returns uuid
language plpgsql security definer set search_path=pg_catalog,finanza_core,auth,pg_temp as $$
declare u uuid:=auth.uid();
begin
 if u is null or not exists(select 1 from finanza_core.workspaces where id=p_workspace and owner_id=u) then raise exception 'No autorizado' using errcode='42501'; end if;
 if p_id is null or p_kind not in ('goal','reminder') or p_kind is null or p_title is null or length(btrim(p_title)) not between 1 and 120 or p_completed is null or
   (p_kind='goal' and (p_target is null or p_target not between 1 and 9000000000000 or p_progress is null or p_progress not between 0 and 9000000000000)) or
   (p_kind='reminder' and (p_target is not null or p_progress is not null or p_due is null)) then raise exception 'Datos inválidos' using errcode='22023'; end if;
 insert into finanza_core.planning_items(id,workspace_id,owner_id,kind,title,target_cop,progress_cop,due_on,completed)
 values(p_id,p_workspace,u,p_kind,btrim(p_title),p_target,p_progress,p_due,p_completed)
 on conflict(id) do update set title=excluded.title,target_cop=excluded.target_cop,progress_cop=excluded.progress_cop,due_on=excluded.due_on,completed=excluded.completed,updated_at=now()
 where planning_items.owner_id=u and planning_items.workspace_id=p_workspace and planning_items.kind=p_kind and not planning_items.archived;
 if not found then raise exception 'No autorizado' using errcode='42501'; end if;
 return p_id;
end $$;
create function finanza_core.archive_planning_item(p_workspace uuid,p_id uuid) returns void
language plpgsql security definer set search_path=pg_catalog,finanza_core,auth,pg_temp as $$
declare u uuid:=auth.uid();
begin
 if u is null then raise exception 'No autorizado' using errcode='42501'; end if;
 update finanza_core.planning_items set archived=true,updated_at=now() where id=p_id and workspace_id=p_workspace and owner_id=u;
 if not found then raise exception 'No autorizado' using errcode='42501'; end if;
end $$;
revoke all on function finanza_core.save_planning_item(uuid,uuid,text,text,bigint,bigint,date,boolean),finanza_core.archive_planning_item(uuid,uuid) from public,anon,authenticated;
grant execute on function finanza_core.save_planning_item(uuid,uuid,text,text,bigint,bigint,date,boolean),finanza_core.archive_planning_item(uuid,uuid) to authenticated;

commit;
