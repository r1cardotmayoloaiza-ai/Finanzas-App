-- PROPUESTA PARA REVISIÓN: no ejecutar sin verificar destino, respaldo y autorización.
-- Instala 001-003 y 007-009; no activa Google ni expone la Data API.
-- No instala archivos, reservas, ni 010-011.
begin;
do $$ begin
 if to_regnamespace('finanza_core') is not null or to_regnamespace('finanza_internal05') is not null then raise exception 'Un esquema de FINANZA ya existe; detener'; end if;
 if to_regprocedure('auth.uid()') is null then raise exception 'auth.uid no disponible'; end if;
end $$;

-- Contenido de 001_core.sql, adaptado a la transacción común.
-- CANDIDATO DE DESARROLLO. Revisar y probar antes de aplicar. No aplicar a producción.

create schema finanza_core;
revoke all on schema finanza_core from public, anon, authenticated;
grant usage on schema finanza_core to authenticated;

create table finanza_core.profiles (
 id uuid primary key references auth.users(id) on delete restrict,
 display_name text not null default '' check (length(display_name)<=120),
 currency text not null default 'COP' check (currency='COP'),
 created_at timestamptz not null default now()
);
create table finanza_core.workspaces (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references auth.users(id) on delete restrict,
 name text not null check(length(btrim(name)) between 1 and 120), created_at timestamptz not null default now(), unique(id,owner_id)
);
create table finanza_core.accounts (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null, owner_id uuid not null,
 name text not null check(length(btrim(name)) between 1 and 120),
 kind text not null check(kind in ('cash','bank','wallet','credit_card')),
 currency text not null default 'COP' check(currency='COP'), archived boolean not null default false,
 unique(id,workspace_id,owner_id), foreign key(workspace_id,owner_id) references finanza_core.workspaces(id,owner_id) on delete restrict
);
create table finanza_core.categories (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null, owner_id uuid not null,
 name text not null check(length(btrim(name)) between 1 and 120), kind text not null check(kind in ('income','expense')),
 unique(id,workspace_id,owner_id), unique(workspace_id,owner_id,name,kind), foreign key(workspace_id,owner_id) references finanza_core.workspaces(id,owner_id) on delete restrict
);
create table finanza_core.contacts (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null, owner_id uuid not null,
 name text not null check(length(btrim(name)) between 1 and 120), archived boolean not null default false,
 unique(id,workspace_id,owner_id), foreign key(workspace_id,owner_id) references finanza_core.workspaces(id,owner_id) on delete restrict
);
create table finanza_core.obligations (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null, owner_id uuid not null,
 contact_id uuid, kind text not null check(kind in ('payable','receivable')),
 description text not null check(length(btrim(description)) between 1 and 500),
 unique(id,workspace_id,owner_id), foreign key(workspace_id,owner_id) references finanza_core.workspaces(id,owner_id) on delete restrict,
 foreign key(contact_id,workspace_id,owner_id) references finanza_core.contacts(id,workspace_id,owner_id) on delete restrict
);
create table finanza_core.operations (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null, owner_id uuid not null,
 idempotency_key uuid not null, payload jsonb not null,
 kind text not null check(kind in ('opening','income','expense','transfer','adjustment_in','adjustment_out','loan_received','loan_given','loan_repayment','debt_payment','card_purchase','card_payment','reversal')),
 reverses_id uuid, description text not null check(length(btrim(description)) between 1 and 500), occurred_on date not null,
 created_at timestamptz not null default now(), unique(id,workspace_id,owner_id), unique(workspace_id,owner_id,idempotency_key),
 unique(workspace_id,owner_id,reverses_id), foreign key(workspace_id,owner_id) references finanza_core.workspaces(id,owner_id) on delete restrict,
 foreign key(reverses_id,workspace_id,owner_id) references finanza_core.operations(id,workspace_id,owner_id) on delete restrict,
 check((kind='reversal')=(reverses_id is not null))
);
create table finanza_core.entries (
 id uuid primary key default gen_random_uuid(), operation_id uuid not null, account_id uuid not null, workspace_id uuid not null, owner_id uuid not null,
 amount_cop bigint not null check(amount_cop <> 0 and amount_cop between -9007199254740991 and 9007199254740991),
 foreign key(operation_id,workspace_id,owner_id) references finanza_core.operations(id,workspace_id,owner_id) on delete restrict,
 foreign key(account_id,workspace_id,owner_id) references finanza_core.accounts(id,workspace_id,owner_id) on delete restrict
);
create table finanza_core.obligation_entries (
 id uuid primary key default gen_random_uuid(), operation_id uuid not null, obligation_id uuid not null, workspace_id uuid not null, owner_id uuid not null,
 principal_cop bigint not null check(principal_cop <> 0 and principal_cop between -9007199254740991 and 9007199254740991),
 foreign key(operation_id,workspace_id,owner_id) references finanza_core.operations(id,workspace_id,owner_id) on delete restrict,
 foreign key(obligation_id,workspace_id,owner_id) references finanza_core.obligations(id,workspace_id,owner_id) on delete restrict
);
create index entries_account_idx on finanza_core.entries(workspace_id,owner_id,account_id);
create index obligation_entries_idx on finanza_core.obligation_entries(workspace_id,owner_id,obligation_id);
create index operations_date_idx on finanza_core.operations(workspace_id,owner_id,occurred_on);

alter table finanza_core.profiles enable row level security;
alter table finanza_core.workspaces enable row level security;
alter table finanza_core.accounts enable row level security;
alter table finanza_core.categories enable row level security;
alter table finanza_core.contacts enable row level security;
alter table finanza_core.obligations enable row level security;
alter table finanza_core.operations enable row level security;
alter table finanza_core.entries enable row level security;
alter table finanza_core.obligation_entries enable row level security;
create policy profile_read on finanza_core.profiles for select to authenticated using(id=auth.uid());
create policy workspace_read on finanza_core.workspaces for select to authenticated using(owner_id=auth.uid());
create policy account_read on finanza_core.accounts for select to authenticated using(owner_id=auth.uid());
create policy category_read on finanza_core.categories for select to authenticated using(owner_id=auth.uid());
create policy contact_read on finanza_core.contacts for select to authenticated using(owner_id=auth.uid());
create policy obligation_read on finanza_core.obligations for select to authenticated using(owner_id=auth.uid());
create policy operation_read on finanza_core.operations for select to authenticated using(owner_id=auth.uid());
create policy entry_read on finanza_core.entries for select to authenticated using(owner_id=auth.uid());
create policy obligation_entry_read on finanza_core.obligation_entries for select to authenticated using(owner_id=auth.uid());
revoke all on all tables in schema finanza_core from public, anon, authenticated;
grant select on all tables in schema finanza_core to authenticated;


-- Contenido de 002_operaciones.sql, adaptado a la transacción común.
-- CANDIDATO DE DESARROLLO. SECURITY DEFINER es necesario porque no se conceden escrituras directas.
-- Ejecutar solo con propietario controlado; auth.uid() se valida y todas las referencias se limitan al propietario y espacio.

create function finanza_core.create_workspace(p_name text) returns uuid
language plpgsql security definer set search_path = pg_catalog, finanza_core, auth, pg_temp as $$
declare v_user uuid := auth.uid(); v_id uuid;
begin
 if v_user is null then raise exception 'No autorizado' using errcode='42501'; end if;
 insert into finanza_core.workspaces(owner_id,name) values(v_user,p_name) returning id into v_id;
 return v_id;
end $$;

create function finanza_core.create_account(p_workspace uuid,p_name text,p_kind text) returns uuid
language plpgsql security definer set search_path = pg_catalog, finanza_core, auth, pg_temp as $$
declare v_user uuid := auth.uid(); v_id uuid;
begin
 if v_user is null or not exists(select 1 from finanza_core.workspaces where id=p_workspace and owner_id=v_user) then raise exception 'No autorizado' using errcode='42501'; end if;
 insert into finanza_core.accounts(workspace_id,owner_id,name,kind) values(p_workspace,v_user,p_name,p_kind) returning id into v_id;
 return v_id;
end $$;

create function finanza_core.create_obligation(p_workspace uuid,p_kind text,p_description text,p_contact uuid default null) returns uuid
language plpgsql security definer set search_path = pg_catalog, finanza_core, auth, pg_temp as $$
declare v_user uuid := auth.uid(); v_id uuid;
begin
 if v_user is null or not exists(select 1 from finanza_core.workspaces where id=p_workspace and owner_id=v_user) then raise exception 'No autorizado' using errcode='42501'; end if;
 insert into finanza_core.obligations(workspace_id,owner_id,kind,description,contact_id) values(p_workspace,v_user,p_kind,p_description,p_contact) returning id into v_id;
 return v_id;
end $$;

create function finanza_core.post_operation(p_workspace uuid,p_key uuid,p_kind text,p_account uuid,p_amount bigint,p_date date,p_description text,p_destination uuid default null,p_obligation uuid default null,p_interest bigint default 0,p_reverses uuid default null) returns uuid
language plpgsql security definer set search_path = pg_catalog, finanza_core, auth, pg_temp as $$
declare v_user uuid := auth.uid(); v_id uuid; v_existing finanza_core.operations%rowtype; v_original finanza_core.operations%rowtype; v_payload jsonb; v_principal bigint; v_balance numeric; v_ob_kind text;
begin
 if v_user is null then raise exception 'No autorizado' using errcode='42501'; end if;
 -- Serialize operations per workspace, including duplicate retries and obligation balances.
 perform 1 from finanza_core.workspaces where id=p_workspace and owner_id=v_user for update;
 if not found then raise exception 'No autorizado' using errcode='42501'; end if;
 if p_key is null or p_date is null or p_description is null or length(btrim(p_description)) not between 1 and 500 then raise exception 'Datos inválidos'; end if;
 if p_date > (statement_timestamp() at time zone 'America/Bogota')::date then raise exception 'No se permiten operaciones confirmadas con fecha futura'; end if;
 v_payload := jsonb_build_object('kind',p_kind,'account',p_account,'amount',p_amount,'date',p_date,'description',p_description,'destination',p_destination,'obligation',p_obligation,'interest',p_interest,'reverses',p_reverses);
 select * into v_existing from finanza_core.operations where workspace_id=p_workspace and owner_id=v_user and idempotency_key=p_key;
 if found then if v_existing.payload <> v_payload then raise exception 'La clave de idempotencia ya se utilizó con otros datos'; end if; return v_existing.id; end if;
 if p_kind not in ('opening','income','expense','transfer','adjustment_in','adjustment_out','loan_received','loan_given','loan_repayment','debt_payment','card_purchase','card_payment','reversal') then raise exception 'Tipo inválido'; end if;
 if p_kind='reversal' then
  if p_reverses is null or p_account is not null or p_amount is not null or p_destination is not null or p_obligation is not null or coalesce(p_interest,0)<>0 then raise exception 'Reversión inválida'; end if;
  select * into v_original from finanza_core.operations where id=p_reverses and workspace_id=p_workspace and owner_id=v_user;
  if not found or v_original.kind='reversal' then raise exception 'Operación original inválida'; end if;
  if p_date < v_original.occurred_on then raise exception 'La reversión no puede ser anterior a la operación original'; end if;
  if exists(select 1 from finanza_core.obligation_entries original join finanza_core.obligation_entries later on later.obligation_id=original.obligation_id and later.workspace_id=original.workspace_id and later.owner_id=original.owner_id join finanza_core.operations op on op.id=later.operation_id and op.workspace_id=later.workspace_id and op.owner_id=later.owner_id where original.operation_id=p_reverses and op.occurred_on>p_date) then raise exception 'La fecha de reversión precede a movimientos posteriores de la obligación'; end if;
  if exists(select 1 from finanza_core.entries original join finanza_core.accounts card on card.id=original.account_id and card.workspace_id=original.workspace_id and card.owner_id=original.owner_id and card.kind='credit_card' join finanza_core.entries later on later.account_id=card.id and later.workspace_id=card.workspace_id and later.owner_id=card.owner_id join finanza_core.operations op on op.id=later.operation_id and op.workspace_id=later.workspace_id and op.owner_id=later.owner_id where original.operation_id=p_reverses and op.occurred_on>p_date) then raise exception 'La fecha de reversión precede a movimientos posteriores de la tarjeta'; end if;
  if exists(select 1 from finanza_core.operations where reverses_id=p_reverses and workspace_id=p_workspace and owner_id=v_user) then raise exception 'Operación ya revertida'; end if;
  -- Prevent a reversal from making an obligation negative after later payments.
  if exists(select 1 from finanza_core.obligation_entries x where x.operation_id=p_reverses and (select coalesce(sum(y.principal_cop),0) from finanza_core.obligation_entries y where y.obligation_id=x.obligation_id and y.workspace_id=p_workspace and y.owner_id=v_user)-x.principal_cop < 0) then raise exception 'La reversión dejaría una obligación negativa'; end if;
  if exists(select 1 from finanza_core.entries x join finanza_core.accounts a on a.id=x.account_id and a.workspace_id=x.workspace_id and a.owner_id=x.owner_id where x.operation_id=p_reverses and a.kind='credit_card' group by x.account_id having (select coalesce(sum(y.amount_cop),0) from finanza_core.entries y where y.account_id=x.account_id and y.workspace_id=p_workspace and y.owner_id=v_user)-sum(x.amount_cop)>0) then raise exception 'La reversión dejaría la tarjeta con saldo a favor'; end if;
 else
  if p_reverses is not null or p_amount is null or p_amount<=0 or p_amount>9007199254740991 or p_interest is null or p_interest<0 or p_interest>p_amount then raise exception 'Importe inválido'; end if;
  if not exists(select 1 from finanza_core.accounts where id=p_account and workspace_id=p_workspace and owner_id=v_user and not archived and ((p_kind='card_purchase' and kind='credit_card') or (p_kind<>'card_purchase' and kind<>'credit_card'))) then raise exception 'Cuenta inválida'; end if;
  if p_kind='opening' and exists(select 1 from finanza_core.entries e join finanza_core.operations op on op.id=e.operation_id and op.workspace_id=e.workspace_id and op.owner_id=e.owner_id where e.account_id=p_account and e.workspace_id=p_workspace and e.owner_id=v_user and op.kind='opening') then raise exception 'La cuenta ya tiene saldo inicial'; end if;
  if p_kind in ('transfer','card_payment') then
   if p_account=p_destination or not exists(select 1 from finanza_core.accounts where id=p_destination and workspace_id=p_workspace and owner_id=v_user and not archived and ((p_kind='transfer' and kind<>'credit_card') or (p_kind='card_payment' and kind='credit_card'))) then raise exception 'Destino inválido'; end if;
   if p_kind='card_payment' and p_amount > -(select coalesce(sum(amount_cop),0) from finanza_core.entries where account_id=p_destination and workspace_id=p_workspace and owner_id=v_user) then raise exception 'El pago excede la obligación de la tarjeta'; end if;
  elsif p_destination is not null then raise exception 'Destino no permitido'; end if;
  if p_kind in ('card_purchase','card_payment') and exists(select 1 from finanza_core.entries e join finanza_core.operations op on op.id=e.operation_id and op.workspace_id=e.workspace_id and op.owner_id=e.owner_id where e.account_id=(case when p_kind='card_purchase' then p_account else p_destination end) and e.workspace_id=p_workspace and e.owner_id=v_user and op.occurred_on>p_date) then raise exception 'La fecha precede a movimientos posteriores de la tarjeta'; end if;
  if p_kind in ('loan_received','loan_given','loan_repayment','debt_payment') then
   select kind into v_ob_kind from finanza_core.obligations where id=p_obligation and workspace_id=p_workspace and owner_id=v_user;
   if not found or v_ob_kind <> (case when p_kind in ('loan_received','debt_payment') then 'payable' else 'receivable' end) then raise exception 'Obligación inválida'; end if;
   if exists(select 1 from finanza_core.obligation_entries e join finanza_core.operations op on op.id=e.operation_id and op.workspace_id=e.workspace_id and op.owner_id=e.owner_id where e.obligation_id=p_obligation and e.workspace_id=p_workspace and e.owner_id=v_user and op.occurred_on>p_date) then raise exception 'La fecha precede a movimientos posteriores de la obligación'; end if;
   if p_kind <> 'debt_payment' and p_interest<>0 then raise exception 'Interés no permitido'; end if;
   v_principal := p_amount-p_interest;
   if v_principal<=0 then raise exception 'El capital debe ser positivo'; end if;
   if p_kind in ('loan_repayment','debt_payment') then
    select coalesce(sum(principal_cop),0) into v_balance from finanza_core.obligation_entries where obligation_id=p_obligation and workspace_id=p_workspace and owner_id=v_user;
    if v_principal>v_balance then raise exception 'El abono excede el saldo pendiente'; end if;
   end if;
  elsif p_obligation is not null or p_interest<>0 then raise exception 'Obligación o interés no permitido'; end if;
 end if;
 insert into finanza_core.operations(workspace_id,owner_id,idempotency_key,payload,kind,reverses_id,description,occurred_on) values(p_workspace,v_user,p_key,v_payload,p_kind,p_reverses,p_description,p_date) returning id into v_id;
 if p_kind='reversal' then
  insert into finanza_core.entries(operation_id,account_id,workspace_id,owner_id,amount_cop) select v_id,account_id,workspace_id,owner_id,-amount_cop from finanza_core.entries where operation_id=p_reverses;
  insert into finanza_core.obligation_entries(operation_id,obligation_id,workspace_id,owner_id,principal_cop) select v_id,obligation_id,workspace_id,owner_id,-principal_cop from finanza_core.obligation_entries where operation_id=p_reverses;
 else
  insert into finanza_core.entries(operation_id,account_id,workspace_id,owner_id,amount_cop) values(v_id,p_account,p_workspace,v_user,case when p_kind in ('expense','transfer','adjustment_out','loan_given','debt_payment','card_purchase','card_payment') then -p_amount else p_amount end);
  if p_kind in ('transfer','card_payment') then insert into finanza_core.entries(operation_id,account_id,workspace_id,owner_id,amount_cop) values(v_id,p_destination,p_workspace,v_user,p_amount); end if;
  if p_kind in ('loan_received','loan_given','loan_repayment','debt_payment') then insert into finanza_core.obligation_entries(operation_id,obligation_id,workspace_id,owner_id,principal_cop) values(v_id,p_obligation,p_workspace,v_user,case when p_kind in ('loan_repayment','debt_payment') then -v_principal else v_principal end); end if;
 end if;
 return v_id;
end $$;

revoke all on all functions in schema finanza_core from public, anon, authenticated;
-- La migración 003 instala auditoría antes de habilitar estas funciones para clientes.


-- Contenido de 003_catalogos_auditoria.sql, adaptado a la transacción común.
-- Desarrollo: cuentas personales únicamente; compartir espacios requiere una migración posterior.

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


-- Contenido de 007_perfiles_onboarding_dev.sql, adaptado a la transacción común.
-- Fase 03: candidata exclusiva para finanza-dev; revisar antes de aplicar.
-- No crea movimientos ni altera saldos existentes.

create table finanza_core.onboarding_preferences (
 user_id uuid primary key default auth.uid() references auth.users(id) on delete restrict,
 primary_profile text not null default 'Finanzas personales' check (primary_profile in ('Estudiante','Empleado','Pensionado','Trabajador independiente','Emprendedor','Comerciante','Empresario','Finanzas personales')),
 secondary_profiles text[] not null default '{}' check (secondary_profiles <@ array['Estudiante','Empleado','Pensionado','Trabajador independiente','Emprendedor','Comerciante','Empresario','Finanzas personales']::text[]),
 goals text[] not null default '{}' check (goals <@ array['Organizar mi dinero','Controlar mis gastos','Ahorrar','Salir de deudas','Cumplir mis sueños','Aumentar mis ventas','Administrar mi negocio','Construir mi patrimonio','Crear un fondo de emergencia','Planificar mi jubilación','Mejorar mis hábitos financieros','Aprender sobre finanzas']::text[]),
 income_frequencies text[] not null default '{}' check (income_frequencies <@ array['Diariamente','Semanalmente','Quincenalmente','Mensualmente','Por trabajos o proyectos','Por ventas','De manera variable','Actualmente no tengo ingresos','Prefiero configurarlo después']::text[]),
 income_sources text[] not null default '{}' check (income_sources <@ array['Salario','Pensión','Ventas','Honorarios','Comisiones','Arriendos','Mesada','Otros ingresos']::text[]),
 approximate_income_cop bigint check (approximate_income_cop between 0 and 9000000000000),
 theme text not null default 'system' check (theme in ('system','light','dark')),
 simple boolean not null default false, hide_values boolean not null default false,
 text_size text not null default 'normal' check (text_size in ('normal','large')),
 dashboard_customized boolean not null default false,
 dashboard_modules text[] not null default '{}' check (dashboard_modules <@ array['Movimientos','Presupuestos','Ahorros','Deudas','Bolsillos de ahorro','Calendario','Clientes y proveedores','Cuentas por cobrar','Cuentas por pagar','Metas de ventas','Mi patrimonio']::text[]),
 current_step smallint not null default 0 check (current_step between 0 and 5),
 completed boolean not null default false,
 updated_at timestamptz not null default now(),
 check (not primary_profile = any(secondary_profiles))
);
alter table finanza_core.onboarding_preferences enable row level security;
create policy onboarding_read on finanza_core.onboarding_preferences for select to authenticated using ((select auth.uid())=user_id);
create policy onboarding_insert on finanza_core.onboarding_preferences for insert to authenticated with check ((select auth.uid())=user_id);
create policy onboarding_update on finanza_core.onboarding_preferences for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
revoke all on finanza_core.onboarding_preferences from public,anon,authenticated;
grant select,insert,update on finanza_core.onboarding_preferences to authenticated;


-- Contenido de 008_ingresos_esperados_candidata.sql, adaptado a la transacción común.
-- Aplicada en finanza-dev el 26 de noviembre de 2026. No ejecutar nuevamente.
-- Depende de 001 y 002. No modifica funciones previas ni abre escrituras directas.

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


-- Contenido de 009_detalle_movimientos_candidata.sql, adaptado a la transacción común.
-- CANDIDATA: no aplicar hasta validar, revisar y confirmar en finanza-dev.
-- Depende de 001-003; no modifica el libro ni habilita escritura directa.

-- Este esquema debe permanecer fuera de los esquemas expuestos por la Data API.
create schema finanza_internal05;
revoke all on schema finanza_internal05 from public,anon,authenticated;
grant usage on schema finanza_internal05 to authenticated;
create table finanza_core.operation_details (
 operation_id uuid primary key, workspace_id uuid not null, owner_id uuid not null,
 category_id uuid, contact_id uuid, income_source text, notes text, receipt_reference text,
 check(income_source is null or length(btrim(income_source)) between 1 and 120),
 check(notes is null or length(notes)<=1000),
 check(receipt_reference is null or length(receipt_reference)<=200),
 foreign key(operation_id,workspace_id,owner_id) references finanza_core.operations(id,workspace_id,owner_id) on delete restrict,
 foreign key(category_id,workspace_id,owner_id) references finanza_core.categories(id,workspace_id,owner_id) on delete restrict,
 foreign key(contact_id,workspace_id,owner_id) references finanza_core.contacts(id,workspace_id,owner_id) on delete restrict
);
alter table finanza_core.operation_details enable row level security;
create policy operation_details_read on finanza_core.operation_details for select to authenticated using(owner_id=auth.uid());
revoke all on finanza_core.operation_details from public,anon,authenticated;
grant select on finanza_core.operation_details to authenticated;
create index operation_details_category_idx on finanza_core.operation_details(workspace_id,owner_id,category_id);
create index operation_details_contact_idx on finanza_core.operation_details(workspace_id,owner_id,contact_id);
create table finanza_core.operation_line_items (
 operation_id uuid not null,workspace_id uuid not null,owner_id uuid not null,
 position integer not null check(position between 1 and 30),
 description text not null check(length(btrim(description)) between 1 and 100),
 quantity integer not null default 1 check(quantity between 1 and 9999),
 amount_cop bigint not null check(amount_cop between 1 and 9000000000000),
 primary key(operation_id,position),
 foreign key(operation_id,workspace_id,owner_id) references finanza_core.operations(id,workspace_id,owner_id) on delete restrict
);
alter table finanza_core.operation_line_items enable row level security;
create policy operation_line_items_read on finanza_core.operation_line_items for select to authenticated using(owner_id=auth.uid());
revoke all on finanza_core.operation_line_items from public,anon,authenticated;
grant select on finanza_core.operation_line_items to authenticated;
create index operation_line_items_workspace_idx on finanza_core.operation_line_items(workspace_id,owner_id,operation_id,position);
create index operations_workspace_date_id_idx on finanza_core.operations(workspace_id,owner_id,occurred_on desc,id desc);
create index entries_workspace_operation_account_idx on finanza_core.entries(workspace_id,owner_id,operation_id,account_id);

-- SECURITY INVOKER: la lectura conserva los permisos y políticas RLS del usuario.
create function finanza_core.search_movements(
 p_workspace uuid,p_kind text default null,p_from date default null,p_to date default null,
 p_text text default null,p_account uuid default null,p_category uuid default null,p_contact uuid default null,
 p_status text default null,p_limit integer default 21,p_offset integer default 0
) returns setof finanza_core.operations language sql stable security invoker
set search_path=pg_catalog,finanza_core,pg_temp as $$
 select o.* from finanza_core.operations o
 where o.workspace_id=p_workspace
  and (p_kind is null or o.kind=p_kind)
  and (p_from is null or o.occurred_on>=p_from) and (p_to is null or o.occurred_on<=p_to)
  and (p_text is null or position(lower(p_text) in lower(o.description))>0)
  and (p_account is null or exists(select 1 from finanza_core.entries e where e.operation_id=o.id and e.workspace_id=o.workspace_id and e.owner_id=o.owner_id and e.account_id=p_account))
  and ((p_category is null and p_contact is null) or exists(select 1 from finanza_core.operation_details d where d.operation_id=coalesce(o.reverses_id,o.id) and d.workspace_id=o.workspace_id and d.owner_id=o.owner_id and (p_category is null or d.category_id=p_category) and (p_contact is null or d.contact_id=p_contact)))
  and (p_status is null or (p_status='reversal' and o.kind='reversal') or (p_status='reversed' and o.kind<>'reversal' and exists(select 1 from finanza_core.operations r where r.workspace_id=o.workspace_id and r.owner_id=o.owner_id and r.reverses_id=o.id)) or (p_status='active' and o.kind<>'reversal' and not exists(select 1 from finanza_core.operations r where r.workspace_id=o.workspace_id and r.owner_id=o.owner_id and r.reverses_id=o.id)))
 order by o.occurred_on desc,o.created_at desc,o.id desc limit least(greatest(coalesce(p_limit,21),1),101) offset greatest(coalesce(p_offset,0),0)
$$;
revoke all on function finanza_core.search_movements(uuid,text,date,date,text,uuid,uuid,uuid,text,integer,integer) from public,anon,authenticated;
grant execute on function finanza_core.search_movements(uuid,text,date,date,text,uuid,uuid,uuid,text,integer,integer) to authenticated;

-- SECURITY DEFINER: conserva la escritura del libro exclusivamente mediante post_operation.
-- El bloqueo por espacio es el mismo que utiliza post_operation y protege la idempotencia.
create function finanza_internal05.post_detailed_movement(
 p_workspace uuid,p_key uuid,p_kind text,p_account uuid,p_amount bigint,p_date date,p_description text,
 p_category uuid default null,p_contact uuid default null,p_source text default null,p_notes text default null,p_receipt text default null
) returns uuid language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); op uuid; existing finanza_core.operation_details%rowtype;
begin
 if u is null or p_key is null or p_kind is null or p_kind not in ('income','expense') then raise exception 'Datos inválidos o no autorizado' using errcode='22023'; end if;
 perform 1 from finanza_core.workspaces where id=p_workspace and owner_id=u for update;
 if not found then raise exception 'No autorizado' using errcode='42501'; end if;
 if p_category is not null and not exists(select 1 from finanza_core.categories where id=p_category and workspace_id=p_workspace and owner_id=u and kind=p_kind) then raise exception 'Categoría inválida' using errcode='22023'; end if;
 if p_contact is not null and not exists(select 1 from finanza_core.contacts where id=p_contact and workspace_id=p_workspace and owner_id=u and not archived) then raise exception 'Contacto inválido' using errcode='22023'; end if;
 if (p_source is not null and (p_kind<>'income' or length(btrim(p_source)) not between 1 and 120)) or length(p_notes)>1000 or length(p_receipt)>200 then raise exception 'Detalle inválido' using errcode='22023'; end if;
 select id into op from finanza_core.operations where workspace_id=p_workspace and owner_id=u and idempotency_key=p_key;
 if found then
  select * into existing from finanza_core.operation_details where operation_id=op and workspace_id=p_workspace and owner_id=u;
  if not found or existing.category_id is distinct from p_category or existing.contact_id is distinct from p_contact or existing.income_source is distinct from p_source or existing.notes is distinct from p_notes or existing.receipt_reference is distinct from p_receipt then raise exception 'Clave ya utilizada con otros detalles' using errcode='22023'; end if;
  return finanza_core.post_operation(p_workspace,p_key,p_kind,p_account,p_amount,p_date,p_description);
 end if;
 op:=finanza_core.post_operation(p_workspace,p_key,p_kind,p_account,p_amount,p_date,p_description);
 insert into finanza_core.operation_details(operation_id,workspace_id,owner_id,category_id,contact_id,income_source,notes,receipt_reference) values(op,p_workspace,u,p_category,p_contact,p_source,p_notes,p_receipt);
 return op;
end $$;
revoke all on function finanza_internal05.post_detailed_movement(uuid,uuid,text,uuid,bigint,date,text,uuid,uuid,text,text,text) from public,anon,authenticated;
grant execute on function finanza_internal05.post_detailed_movement(uuid,uuid,text,uuid,bigint,date,text,uuid,uuid,text,text,text) to authenticated;

-- Interfaz invocadora para PostgREST; las validaciones y la escritura viven en el esquema no expuesto.
create function finanza_core.post_detailed_movement(
 p_workspace uuid,p_key uuid,p_kind text,p_account uuid,p_amount bigint,p_date date,p_description text,
 p_category uuid default null,p_contact uuid default null,p_source text default null,p_notes text default null,p_receipt text default null
) returns uuid language sql security invoker set search_path='' as $$
 select finanza_internal05.post_detailed_movement(p_workspace,p_key,p_kind,p_account,p_amount,p_date,p_description,p_category,p_contact,p_source,p_notes,p_receipt)
$$;
revoke all on function finanza_core.post_detailed_movement(uuid,uuid,text,uuid,bigint,date,text,uuid,uuid,text,text,text) from public,anon,authenticated;
grant execute on function finanza_core.post_detailed_movement(uuid,uuid,text,uuid,bigint,date,text,uuid,uuid,text,text,text) to authenticated;

create function finanza_internal05.post_itemized_movement(
 p_workspace uuid,p_key uuid,p_kind text,p_account uuid,p_amount bigint,p_date date,p_description text,
 p_category uuid default null,p_contact uuid default null,p_source text default null,p_notes text default null,p_receipt text default null,p_items jsonb default '[]'::jsonb
) returns uuid language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); op uuid; input_items jsonb; stored_items jsonb; line_total numeric;
begin
 if u is null or p_items is null then raise exception 'Detalle de factura inválido' using errcode='22023'; end if;
 if jsonb_typeof(p_items)<>'array' then raise exception 'Detalle de factura inválido' using errcode='22023'; end if;
 if jsonb_array_length(p_items)<1 or jsonb_array_length(p_items)>30 then raise exception 'Detalle de factura inválido' using errcode='22023'; end if;
 if exists(select 1 from jsonb_array_elements(p_items) item where jsonb_typeof(item)<>'object' or jsonb_typeof(item->'description')<>'string' or nullif(btrim(item->>'description'),'') is null or length(btrim(item->>'description'))>100 or coalesce(item->>'quantity','') !~ '^[1-9][0-9]{0,3}$' or coalesce(item->>'amount','') !~ '^[1-9][0-9]{0,12}$' or case when coalesce(item->>'amount','') ~ '^[1-9][0-9]{0,12}$' then (item->>'amount')::numeric>9000000000000 else false end) then raise exception 'Producto o valor inválido' using errcode='22023'; end if;
 select sum((item->>'amount')::numeric),jsonb_agg(jsonb_build_object('description',btrim(item->>'description'),'quantity',(item->>'quantity')::integer,'amount',(item->>'amount')::bigint) order by ord) into line_total,input_items from jsonb_array_elements(p_items) with ordinality as rows(item,ord);
 if p_amount is null or p_amount<1 or p_amount<>line_total then raise exception 'La suma de las líneas no coincide con el total del movimiento' using errcode='22023'; end if;
 op:=finanza_internal05.post_detailed_movement(p_workspace,p_key,p_kind,p_account,p_amount,p_date,p_description,p_category,p_contact,p_source,p_notes,p_receipt);
 select jsonb_agg(jsonb_build_object('description',description,'quantity',quantity,'amount',amount_cop) order by position) into stored_items from finanza_core.operation_line_items where operation_id=op and workspace_id=p_workspace and owner_id=u;
 if stored_items is not null then if stored_items is distinct from input_items then raise exception 'Clave ya utilizada con otro desglose' using errcode='22023'; end if;return op;end if;
 insert into finanza_core.operation_line_items(operation_id,workspace_id,owner_id,position,description,quantity,amount_cop) select op,p_workspace,u,ord::integer,btrim(item->>'description'),(item->>'quantity')::integer,(item->>'amount')::bigint from jsonb_array_elements(p_items) with ordinality as rows(item,ord);
 return op;
end $$;
revoke all on function finanza_internal05.post_itemized_movement(uuid,uuid,text,uuid,bigint,date,text,uuid,uuid,text,text,text,jsonb) from public,anon,authenticated;
grant execute on function finanza_internal05.post_itemized_movement(uuid,uuid,text,uuid,bigint,date,text,uuid,uuid,text,text,text,jsonb) to authenticated;
create function finanza_core.post_itemized_movement(
 p_workspace uuid,p_key uuid,p_kind text,p_account uuid,p_amount bigint,p_date date,p_description text,
 p_category uuid default null,p_contact uuid default null,p_source text default null,p_notes text default null,p_receipt text default null,p_items jsonb default '[]'::jsonb
) returns uuid language sql security invoker set search_path='' as $$ select finanza_internal05.post_itemized_movement(p_workspace,p_key,p_kind,p_account,p_amount,p_date,p_description,p_category,p_contact,p_source,p_notes,p_receipt,p_items) $$;
revoke all on function finanza_core.post_itemized_movement(uuid,uuid,text,uuid,bigint,date,text,uuid,uuid,text,text,text,jsonb) from public,anon,authenticated;
grant execute on function finanza_core.post_itemized_movement(uuid,uuid,text,uuid,bigint,date,text,uuid,uuid,text,text,text,jsonb) to authenticated;
notify pgrst,'reload schema';

-- La instalación completa se cancela si alguna verificación falla.
do $$ declare failures integer; begin
 select count(*) into failures from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='finanza_core' and c.relkind in ('r','p') and (not c.relrowsecurity or has_table_privilege('anon',c.oid,'SELECT') or has_table_privilege('authenticated',c.oid,'DELETE') or (c.relname <> 'onboarding_preferences' and (has_table_privilege('authenticated',c.oid,'INSERT') or has_table_privilege('authenticated',c.oid,'UPDATE'))));
 if failures <> 0 then raise exception 'Tablas con permisos o RLS inesperados: %', failures; end if;
 select count(*) into failures from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('finanza_core','finanza_internal05') and has_function_privilege('anon',p.oid,'EXECUTE');
 if failures <> 0 then raise exception 'Funciones ejecutables por anon: %', failures; end if;
 if has_schema_privilege('anon','finanza_core','USAGE') or has_schema_privilege('authenticated','finanza_core','CREATE') or has_schema_privilege('anon','finanza_internal05','USAGE') or has_schema_privilege('authenticated','finanza_internal05','CREATE') then raise exception 'Permisos de esquema inesperados'; end if;
end $$;
commit;
