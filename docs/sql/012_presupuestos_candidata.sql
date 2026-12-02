-- Candidata: ensayar con datos sintéticos antes de aplicarla. No modifica el libro.
begin;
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
commit;
