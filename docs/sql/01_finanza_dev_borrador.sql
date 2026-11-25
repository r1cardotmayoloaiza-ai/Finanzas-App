-- BORRADOR NO VALIDADO. NO EJECUTAR hasta revisar contra el estado de finanza-dev.
-- Es aditivo; no elimina ni modifica datos existentes. No implementa aún operaciones RPC.
begin;

create schema if not exists finanza_core;

create table finanza_core.workspaces (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete restrict,
  name text not null check (length(trim(name)) between 1 and 120),
  created_at timestamptz not null default now(),
  unique (id, owner_id)
);

create table finanza_core.accounts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  owner_id uuid not null,
  name text not null check (length(trim(name)) between 1 and 120),
  currency text not null default 'COP' check (currency = 'COP'),
  kind text not null check (kind in ('cash','bank','wallet','credit_card')),
  created_at timestamptz not null default now(),
  unique (id, workspace_id, owner_id),
  foreign key (workspace_id, owner_id) references finanza_core.workspaces(id, owner_id) on delete restrict
);

create table finanza_core.operations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  owner_id uuid not null,
  idempotency_key uuid not null,
  kind text not null check (kind in ('opening','income','expense','transfer','adjustment','reversal')),
  reverses_id uuid,
  description text not null check (length(trim(description)) between 1 and 500),
  occurred_on date not null,
  created_at timestamptz not null default now(),
  unique (id, workspace_id, owner_id),
  unique (workspace_id, owner_id, idempotency_key),
  unique (workspace_id, owner_id, reverses_id),
  foreign key (workspace_id, owner_id) references finanza_core.workspaces(id, owner_id) on delete restrict,
  foreign key (reverses_id, workspace_id, owner_id) references finanza_core.operations(id, workspace_id, owner_id) on delete restrict,
  check ((kind = 'reversal') = (reverses_id is not null))
);

create table finanza_core.entries (
  id uuid primary key default gen_random_uuid(),
  operation_id uuid not null,
  account_id uuid not null,
  workspace_id uuid not null,
  owner_id uuid not null,
  amount_cop bigint not null check (amount_cop <> 0 and amount_cop between -9007199254740991 and 9007199254740991),
  foreign key (operation_id, workspace_id, owner_id) references finanza_core.operations(id, workspace_id, owner_id) on delete restrict,
  foreign key (account_id, workspace_id, owner_id) references finanza_core.accounts(id, workspace_id, owner_id) on delete restrict
);

create index entries_account_idx on finanza_core.entries(account_id, workspace_id, owner_id);
create index operations_period_idx on finanza_core.operations(workspace_id, occurred_on);
alter table finanza_core.workspaces enable row level security;
alter table finanza_core.accounts enable row level security;
alter table finanza_core.operations enable row level security;
alter table finanza_core.entries enable row level security;

create policy own_workspaces_read on finanza_core.workspaces for select to authenticated using (owner_id = auth.uid());
create policy own_accounts_read on finanza_core.accounts for select to authenticated using (owner_id = auth.uid());
create policy own_operations_read on finanza_core.operations for select to authenticated using (owner_id = auth.uid());
create policy own_entries_read on finanza_core.entries for select to authenticated using (owner_id = auth.uid());

revoke all on all tables in schema finanza_core from anon, authenticated;
grant usage on schema finanza_core to authenticated;
grant select on finanza_core.workspaces, finanza_core.accounts, finanza_core.operations, finanza_core.entries to authenticated;
-- Intentionally no write grants. Reviewed RPCs must enforce ownership, balanced transfers,
-- correct reversals, atomicity and idempotency before any financial writes are enabled.
commit;
