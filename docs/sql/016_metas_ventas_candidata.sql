-- Candidata aditiva; probar con datos sintéticos antes de aplicar.
begin;
create table finanza_core.sales_goals (
 workspace_id uuid not null, owner_id uuid not null,
 month date not null check(extract(day from month)=1),
 target_cop bigint not null check(target_cop between 1 and 9000000000000),
 sold_cop bigint not null check(sold_cop between 0 and 9000000000000),
 collected_cop bigint not null check(collected_cop between 0 and 9000000000000),
 updated_at timestamptz not null default now(),
 primary key(workspace_id,owner_id,month),
 foreign key(workspace_id,owner_id) references finanza_core.workspaces(id,owner_id) on delete restrict
);
alter table finanza_core.sales_goals enable row level security;
create policy sales_goals_read on finanza_core.sales_goals for select to authenticated using(owner_id=auth.uid());
revoke all on finanza_core.sales_goals from public,anon,authenticated;
grant select on finanza_core.sales_goals to authenticated;
create function finanza_core.set_sales_goal(p_workspace uuid,p_month date,p_target bigint,p_sold bigint,p_collected bigint) returns void
language plpgsql security definer set search_path=pg_catalog,finanza_core,auth,pg_temp as $$
declare u uuid:=auth.uid();
begin
 if u is null or not exists(select 1 from finanza_core.workspaces where id=p_workspace and owner_id=u) then raise exception 'No autorizado' using errcode='42501'; end if;
 if p_month is null or extract(day from p_month)<>1 or p_target is null or p_target not between 1 and 9000000000000 or p_sold is null or p_sold not between 0 and 9000000000000 or p_collected is null or p_collected not between 0 and 9000000000000 then raise exception 'Datos inválidos' using errcode='22023'; end if;
 insert into finanza_core.sales_goals(workspace_id,owner_id,month,target_cop,sold_cop,collected_cop)
 values(p_workspace,u,p_month,p_target,p_sold,p_collected)
 on conflict(workspace_id,owner_id,month) do update set target_cop=excluded.target_cop,sold_cop=excluded.sold_cop,collected_cop=excluded.collected_cop,updated_at=now();
end $$;
revoke all on function finanza_core.set_sales_goal(uuid,date,bigint,bigint,bigint) from public,anon,authenticated;
grant execute on function finanza_core.set_sales_goal(uuid,date,bigint,bigint,bigint) to authenticated;
commit;
