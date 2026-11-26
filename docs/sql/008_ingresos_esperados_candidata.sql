-- Aplicada en finanza-dev el 26 de noviembre de 2026. No ejecutar nuevamente.
-- Depende de 001 y 002. No modifica funciones previas ni abre escrituras directas.
begin;
create table finanza_core.expected_incomes (
 id uuid primary key, workspace_id uuid not null, owner_id uuid not null,
 account_id uuid not null, description text not null check(length(btrim(description)) between 1 and 500),
 amount_cop bigint not null check(amount_cop between 1 and 9000000000000), due_on date not null,
 operation_id uuid, confirmation_key uuid, confirmed_on date,
 created_at timestamptz not null default now(),
 unique(id,workspace_id,owner_id), unique(operation_id),
 foreign key(workspace_id,owner_id) references finanza_core.workspaces(id,owner_id) on delete restrict,
 foreign key(account_id,workspace_id,owner_id) references finanza_core.accounts(id,workspace_id,owner_id) on delete restrict,
 foreign key(operation_id,workspace_id,owner_id) references finanza_core.operations(id,workspace_id,owner_id) on delete restrict,
 check((operation_id is null and confirmation_key is null and confirmed_on is null) or (operation_id is not null and confirmation_key is not null and confirmed_on is not null))
);
alter table finanza_core.expected_incomes enable row level security;
create policy expected_income_read on finanza_core.expected_incomes for select to authenticated using(owner_id=auth.uid());
revoke all on finanza_core.expected_incomes from public,anon,authenticated;
grant select on finanza_core.expected_incomes to authenticated;
create index expected_income_due_idx on finanza_core.expected_incomes(workspace_id,owner_id,due_on);

-- SECURITY DEFINER: la tabla no concede escritura directa. Valida identidad y propiedad.
create function finanza_core.create_expected_income(p_id uuid,p_workspace uuid,p_account uuid,p_description text,p_amount bigint,p_due date) returns uuid
language plpgsql security definer set search_path=pg_catalog,finanza_core,auth,pg_temp as $$
declare u uuid:=auth.uid(); prior finanza_core.expected_incomes%rowtype;
begin
 if u is null or p_id is null or p_due is null or p_amount is null or p_amount not between 1 and 9000000000000 or p_description is null or length(btrim(p_description)) not between 1 and 500 then raise exception 'Datos inválidos' using errcode='22023'; end if;
 if not exists(select 1 from finanza_core.workspaces where id=p_workspace and owner_id=u) or not exists(select 1 from finanza_core.accounts where id=p_account and workspace_id=p_workspace and owner_id=u and kind<>'credit_card' and not archived) then raise exception 'No autorizado' using errcode='42501'; end if;
 insert into finanza_core.expected_incomes(id,workspace_id,owner_id,account_id,description,amount_cop,due_on) values(p_id,p_workspace,u,p_account,btrim(p_description),p_amount,p_due) on conflict(id) do nothing;
 select * into prior from finanza_core.expected_incomes where id=p_id and workspace_id=p_workspace and owner_id=u;
 if not found or prior.account_id<>p_account or prior.description<>btrim(p_description) or prior.amount_cop<>p_amount or prior.due_on<>p_due then raise exception 'Identificador reutilizado con otros datos' using errcode='22023'; end if;
 return prior.id;
end $$;

-- La confirmación enlaza una única operación idempotente del libro en la misma transacción.
create function finanza_core.confirm_expected_income(p_id uuid,p_workspace uuid,p_key uuid,p_date date) returns uuid
language plpgsql security definer set search_path=pg_catalog,finanza_core,auth,pg_temp as $$
declare u uuid:=auth.uid(); item finanza_core.expected_incomes%rowtype; op uuid;
begin
 if u is null or p_key is null or p_date is null then raise exception 'No autorizado' using errcode='42501'; end if;
 -- Mismo orden que post_operation: serializa por espacio antes de comprobar la clave.
 perform 1 from finanza_core.workspaces where id=p_workspace and owner_id=u for update;
 if not found then raise exception 'No autorizado' using errcode='42501'; end if;
 select * into item from finanza_core.expected_incomes where id=p_id and workspace_id=p_workspace and owner_id=u for update;
 if not found then raise exception 'No autorizado' using errcode='42501'; end if;
 if item.operation_id is not null then
  if item.confirmation_key<>p_key or item.confirmed_on<>p_date then raise exception 'Ingreso ya confirmado' using errcode='22023'; end if;
  return item.operation_id;
 end if;
 if exists(select 1 from finanza_core.operations where workspace_id=p_workspace and owner_id=u and idempotency_key=p_key) then raise exception 'Clave ya utilizada' using errcode='22023'; end if;
 op:=finanza_core.post_operation(p_workspace,p_key,'income',item.account_id,item.amount_cop,p_date,item.description);
 update finanza_core.expected_incomes set operation_id=op,confirmation_key=p_key,confirmed_on=p_date where id=p_id and workspace_id=p_workspace and owner_id=u;
 return op;
end $$;
revoke all on function finanza_core.create_expected_income(uuid,uuid,uuid,text,bigint,date) from public,anon,authenticated;
revoke all on function finanza_core.confirm_expected_income(uuid,uuid,uuid,date) from public,anon,authenticated;
grant execute on function finanza_core.create_expected_income(uuid,uuid,uuid,text,bigint,date) to authenticated;
grant execute on function finanza_core.confirm_expected_income(uuid,uuid,uuid,date) to authenticated;
commit;
