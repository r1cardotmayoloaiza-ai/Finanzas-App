-- FINANZA: ejecuta este archivo en el SQL Editor de Supabase.
create extension if not exists "uuid-ossp";

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  currency text not null default 'COP',
  locale text not null default 'es-CO',
  timezone text not null default 'America/Bogota',
  created_at timestamptz not null default now()
);
create table public.accounts (
  id uuid primary key default uuid_generate_v4(), user_id uuid not null references auth.users(id) on delete cascade,
  name text not null, type text not null, balance numeric(14,2) not null default 0, color text, created_at timestamptz not null default now()
);
create table public.categories (
  id uuid primary key default uuid_generate_v4(), user_id uuid not null references auth.users(id) on delete cascade,
  name text not null, type text not null check (type in ('income','expense')), color text, icon text, unique(user_id,name,type)
);
create table public.transactions (
  id uuid primary key default uuid_generate_v4(), user_id uuid not null references auth.users(id) on delete cascade,
  account_id uuid not null references public.accounts(id) on delete restrict, category_id uuid references public.categories(id) on delete set null,
  type text not null check (type in ('income','expense','transfer')), amount numeric(14,2) not null check (amount > 0), description text not null,
  occurred_at date not null default current_date, notes text, receipt_path text, recurring boolean not null default false, transfer_group_id uuid, created_at timestamptz not null default now()
);
create table public.budgets (id uuid primary key default uuid_generate_v4(), user_id uuid not null references auth.users(id) on delete cascade, category_id uuid references public.categories(id) on delete cascade, amount numeric(14,2) not null check (amount > 0), period_start date not null, period_end date not null);
create table public.debts (id uuid primary key default uuid_generate_v4(), user_id uuid not null references auth.users(id) on delete cascade, creditor text not null, initial_amount numeric(14,2) not null, pending_amount numeric(14,2) not null, due_date date, installments integer, installment_amount numeric(14,2), status text not null default 'active');
create table public.goals (id uuid primary key default uuid_generate_v4(), user_id uuid not null references auth.users(id) on delete cascade, name text not null, target_amount numeric(14,2) not null, saved_amount numeric(14,2) not null default 0, target_date date);

alter table public.profiles enable row level security; alter table public.accounts enable row level security; alter table public.categories enable row level security; alter table public.transactions enable row level security; alter table public.budgets enable row level security; alter table public.debts enable row level security; alter table public.goals enable row level security;
create policy "own profile" on public.profiles for all using (auth.uid() = id) with check (auth.uid() = id);
create policy "own accounts" on public.accounts for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own categories" on public.categories for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own transactions" on public.transactions for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own budgets" on public.budgets for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own debts" on public.debts for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own goals" on public.goals for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
