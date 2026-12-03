begin;
create table finanza_core.savings_pots (
 id uuid primary key, workspace_id uuid not null, owner_id uuid not null, name text not null check(length(btrim(name)) between 1 and 120), created_at timestamptz not null default now(),
 unique(id,workspace_id,owner_id), foreign key(workspace_id,owner_id) references finanza_core.workspaces(id,owner_id)
);
create table finanza_core.savings_deposits (
 id uuid primary key, workspace_id uuid not null, owner_id uuid not null, pot_id uuid not null, amount_cop bigint not null check(amount_cop between 1 and 9000000000000), created_at timestamptz not null default now(),
 foreign key(pot_id,workspace_id,owner_id) references finanza_core.savings_pots(id,workspace_id,owner_id)
);
create table finanza_core.savings_withdrawals (
 id uuid primary key, workspace_id uuid not null, owner_id uuid not null, pot_id uuid not null, amount_cop bigint not null check(amount_cop between 1 and 9000000000000), created_at timestamptz not null default now(),
 foreign key(pot_id,workspace_id,owner_id) references finanza_core.savings_pots(id,workspace_id,owner_id)
);
alter table finanza_core.savings_withdrawals enable row level security;
create policy savings_withdrawals_read on finanza_core.savings_withdrawals for select to authenticated using(owner_id=auth.uid());
revoke all on finanza_core.savings_withdrawals from public,anon,authenticated;
grant select on finanza_core.savings_withdrawals to authenticated;
create index savings_withdrawals_pot_idx on finanza_core.savings_withdrawals(workspace_id,owner_id,pot_id);
alter table finanza_core.savings_pots enable row level security;
alter table finanza_core.savings_deposits enable row level security;
create policy savings_pots_read on finanza_core.savings_pots for select to authenticated using(owner_id=auth.uid());
create policy savings_deposits_read on finanza_core.savings_deposits for select to authenticated using(owner_id=auth.uid());
revoke all on finanza_core.savings_pots,finanza_core.savings_deposits from public,anon,authenticated;
grant select on finanza_core.savings_pots,finanza_core.savings_deposits to authenticated;
create index savings_deposits_pot_idx on finanza_core.savings_deposits(workspace_id,owner_id,pot_id);
create function finanza_core.create_savings_pot(p_workspace uuid,p_id uuid,p_name text) returns uuid
language plpgsql security definer set search_path=pg_catalog,finanza_core,auth,pg_temp as $$
declare u uuid:=auth.uid(); existing finanza_core.savings_pots%rowtype;
begin
 if u is null or p_id is null or p_name is null or length(btrim(p_name)) not between 1 and 120 then raise exception 'Datos inválidos'; end if;
 perform 1 from finanza_core.workspaces where id=p_workspace and owner_id=u for update;
 if not found then raise exception 'No autorizado' using errcode='42501'; end if;
 insert into finanza_core.savings_pots(id,workspace_id,owner_id,name) values(p_id,p_workspace,u,btrim(p_name)) on conflict(id) do nothing;
 select * into existing from finanza_core.savings_pots where id=p_id and workspace_id=p_workspace and owner_id=u;
 if not found or existing.name<>btrim(p_name) then raise exception 'Identificador reutilizado'; end if;
 return p_id;
end $$;
create function finanza_core.add_savings_deposit(p_workspace uuid,p_pot uuid,p_id uuid,p_amount bigint) returns uuid
language plpgsql security definer set search_path=pg_catalog,finanza_core,auth,pg_temp as $$
declare u uuid:=auth.uid(); existing finanza_core.savings_deposits%rowtype; total numeric;
begin
 if u is null or p_id is null or p_amount is null or p_amount not between 1 and 9000000000000 then raise exception 'Datos inválidos'; end if;
 perform 1 from finanza_core.workspaces where id=p_workspace and owner_id=u for update;
 if not found then raise exception 'No autorizado' using errcode='42501'; end if;
 select * into existing from finanza_core.savings_deposits where id=p_id;
 if found then
  if existing.workspace_id<>p_workspace or existing.owner_id<>u or existing.pot_id<>p_pot or existing.amount_cop<>p_amount then raise exception 'Identificador reutilizado'; end if;
  return p_id;
 end if;
 perform 1 from finanza_core.savings_pots where id=p_pot and workspace_id=p_workspace and owner_id=u for update;
 if not found then raise exception 'Ahorro no disponible' using errcode='42501'; end if;
 select coalesce((select sum(amount_cop) from finanza_core.savings_deposits where workspace_id=p_workspace and owner_id=u and pot_id=p_pot),0)-coalesce((select sum(amount_cop) from finanza_core.savings_withdrawals where workspace_id=p_workspace and owner_id=u and pot_id=p_pot),0) into total;
 if total+p_amount>9000000000000 then raise exception 'El ahorro supera el límite permitido'; end if;
 insert into finanza_core.savings_deposits(id,workspace_id,owner_id,pot_id,amount_cop) values(p_id,p_workspace,u,p_pot,p_amount);
 return p_id;
end $$;
create function finanza_core.withdraw_savings(p_workspace uuid,p_pot uuid,p_id uuid,p_amount bigint) returns uuid
language plpgsql security definer set search_path=pg_catalog,finanza_core,auth,pg_temp as $$
declare u uuid:=auth.uid(); existing finanza_core.savings_withdrawals%rowtype; total numeric;
begin
 if u is null or p_id is null or p_amount is null or p_amount not between 1 and 9000000000000 then raise exception 'Datos inválidos'; end if;
 perform 1 from finanza_core.workspaces where id=p_workspace and owner_id=u for update;
 if not found then raise exception 'No autorizado' using errcode='42501'; end if;
 select * into existing from finanza_core.savings_withdrawals where id=p_id;
 if found then
  if existing.workspace_id<>p_workspace or existing.owner_id<>u or existing.pot_id<>p_pot or existing.amount_cop<>p_amount then raise exception 'Identificador reutilizado'; end if;
  return p_id;
 end if;
 perform 1 from finanza_core.savings_pots where id=p_pot and workspace_id=p_workspace and owner_id=u for update;
 if not found then raise exception 'Ahorro no disponible' using errcode='42501'; end if;
 select coalesce((select sum(amount_cop) from finanza_core.savings_deposits where workspace_id=p_workspace and owner_id=u and pot_id=p_pot),0)-coalesce((select sum(amount_cop) from finanza_core.savings_withdrawals where workspace_id=p_workspace and owner_id=u and pot_id=p_pot),0) into total;
 if p_amount>total then raise exception 'El retiro supera el saldo ahorrado'; end if;
 insert into finanza_core.savings_withdrawals(id,workspace_id,owner_id,pot_id,amount_cop) values(p_id,p_workspace,u,p_pot,p_amount);
 return p_id;
end $$;
revoke all on function finanza_core.withdraw_savings(uuid,uuid,uuid,bigint) from public,anon;
grant execute on function finanza_core.withdraw_savings(uuid,uuid,uuid,bigint) to authenticated;
revoke all on function finanza_core.create_savings_pot(uuid,uuid,text),finanza_core.add_savings_deposit(uuid,uuid,uuid,bigint) from public,anon;
grant execute on function finanza_core.create_savings_pot(uuid,uuid,text),finanza_core.add_savings_deposit(uuid,uuid,uuid,bigint) to authenticated;
commit;
