begin;
create table finanza_core.savings_goal_expenses (
 id uuid primary key, workspace_id uuid not null, owner_id uuid not null,
 pot_id uuid not null, goal_id uuid not null, amount_cop bigint not null check(amount_cop between 1 and 9000000000000),
 description text not null check(length(btrim(description)) between 1 and 120),
 occurred_on date not null, reversed_at timestamptz, created_at timestamptz not null default now(),
 foreign key(id) references finanza_core.savings_withdrawals(id),
 foreign key(pot_id,workspace_id,owner_id) references finanza_core.savings_pots(id,workspace_id,owner_id),
 foreign key(goal_id) references finanza_core.planning_items(id)
);
alter table finanza_core.savings_goal_expenses enable row level security;
create policy savings_goal_expenses_read on finanza_core.savings_goal_expenses for select to authenticated using(owner_id=auth.uid());
revoke all on finanza_core.savings_goal_expenses from public,anon,authenticated;
grant select on finanza_core.savings_goal_expenses to authenticated;
create index savings_goal_expenses_date_idx on finanza_core.savings_goal_expenses(workspace_id,owner_id,occurred_on);
create function finanza_core.spend_goal_savings(p_workspace uuid,p_goal uuid,p_pot uuid,p_key uuid,p_amount bigint,p_description text) returns uuid
language plpgsql security definer set search_path=pg_catalog,finanza_core,auth,pg_temp as $$
declare u uuid:=auth.uid(); prior finanza_core.savings_goal_expenses%rowtype;
begin
 if u is null or p_key is null or p_description is null or length(btrim(p_description)) not between 1 and 120 or p_amount is null or p_amount not between 1 and 9000000000000 then raise exception 'Datos inválidos' using errcode='22023'; end if;
 perform 1 from finanza_core.workspaces where id=p_workspace and owner_id=u for update;
 if not found then raise exception 'No autorizado' using errcode='42501'; end if;
 select * into prior from finanza_core.savings_goal_expenses where id=p_key;
 if found then
  if prior.workspace_id<>p_workspace or prior.owner_id<>u or prior.pot_id<>p_pot or prior.goal_id<>p_goal or prior.amount_cop<>p_amount or prior.description<>btrim(p_description) then raise exception 'Identificador reutilizado'; end if;
  return p_key;
 end if;
 if not exists(select 1 from finanza_core.planning_items where id=p_goal and workspace_id=p_workspace and owner_id=u and kind='goal' and not archived) then raise exception 'Meta no disponible' using errcode='42501'; end if;
 if exists(select 1 from finanza_core.savings_withdrawals where id=p_key) then raise exception 'Identificador reutilizado'; end if;
 perform finanza_core.withdraw_savings(p_workspace,p_pot,p_key,p_amount);
 insert into finanza_core.savings_goal_expenses(id,workspace_id,owner_id,pot_id,goal_id,amount_cop,description,occurred_on)
 values(p_key,p_workspace,u,p_pot,p_goal,p_amount,btrim(p_description),(statement_timestamp() at time zone 'America/Bogota')::date);
 return p_key;
end $$;
revoke all on function finanza_core.spend_goal_savings(uuid,uuid,uuid,uuid,bigint,text) from public,anon;
grant execute on function finanza_core.spend_goal_savings(uuid,uuid,uuid,uuid,bigint,text) to authenticated;
create table finanza_core.savings_goal_expense_reversals (
 id uuid primary key, expense_id uuid not null unique references finanza_core.savings_goal_expenses(id),
 workspace_id uuid not null, owner_id uuid not null, created_at timestamptz not null default now(),
 foreign key(id) references finanza_core.savings_deposits(id),
 foreign key(workspace_id,owner_id) references finanza_core.workspaces(id,owner_id)
);
alter table finanza_core.savings_goal_expense_reversals enable row level security;
create policy savings_goal_expense_reversals_read on finanza_core.savings_goal_expense_reversals for select to authenticated using(owner_id=auth.uid());
revoke all on finanza_core.savings_goal_expense_reversals from public,anon,authenticated;
grant select on finanza_core.savings_goal_expense_reversals to authenticated;
create function finanza_core.reverse_goal_savings_expense(p_workspace uuid,p_expense uuid,p_key uuid) returns uuid
language plpgsql security definer set search_path=pg_catalog,finanza_core,auth,pg_temp as $$
declare u uuid:=auth.uid(); item finanza_core.savings_goal_expenses%rowtype; prior finanza_core.savings_goal_expense_reversals%rowtype;
begin
 if u is null or p_key is null then raise exception 'Datos inválidos'; end if;
 perform 1 from finanza_core.workspaces where id=p_workspace and owner_id=u for update;
 if not found then raise exception 'No autorizado' using errcode='42501'; end if;
 select * into prior from finanza_core.savings_goal_expense_reversals where id=p_key;
 if found then
  if prior.owner_id<>u or prior.workspace_id<>p_workspace or prior.expense_id<>p_expense then raise exception 'Identificador reutilizado'; end if;
  return p_key;
 end if;
 select * into item from finanza_core.savings_goal_expenses where id=p_expense and workspace_id=p_workspace and owner_id=u for update;
 if not found then raise exception 'Gasto no disponible' using errcode='42501'; end if;
 if item.reversed_at is not null then raise exception 'El gasto ya fue revertido'; end if;
 if exists(select 1 from finanza_core.savings_deposits where id=p_key) then raise exception 'Identificador reutilizado'; end if;
 perform finanza_core.add_savings_deposit(p_workspace,item.pot_id,p_key,item.amount_cop);
 insert into finanza_core.savings_goal_expense_reversals(id,expense_id,workspace_id,owner_id) values(p_key,p_expense,p_workspace,u);
 update finanza_core.savings_goal_expenses set reversed_at=now() where id=p_expense and workspace_id=p_workspace and owner_id=u;
 return p_key;
end $$;
revoke all on function finanza_core.reverse_goal_savings_expense(uuid,uuid,uuid) from public,anon;
grant execute on function finanza_core.reverse_goal_savings_expense(uuid,uuid,uuid) to authenticated;
commit;
