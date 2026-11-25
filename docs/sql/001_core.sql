-- CANDIDATO DE DESARROLLO. Revisar y probar antes de aplicar. No aplicar a producción.
begin;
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
commit;
