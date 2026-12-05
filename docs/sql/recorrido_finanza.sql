-- Guarda si cada usuario ya vio o saltó el recorrido. No modifica movimientos ni saldos.
begin;
create table if not exists finanza_core.product_tour_completion (
  user_id uuid primary key references auth.users(id) on delete cascade,
  completed_at timestamptz not null default now()
);
alter table finanza_core.product_tour_completion enable row level security;
drop policy if exists product_tour_read_own on finanza_core.product_tour_completion;
create policy product_tour_read_own on finanza_core.product_tour_completion for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists product_tour_insert_own on finanza_core.product_tour_completion;
create policy product_tour_insert_own on finanza_core.product_tour_completion for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists product_tour_update_own on finanza_core.product_tour_completion;
create policy product_tour_update_own on finanza_core.product_tour_completion for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on finanza_core.product_tour_completion from public, anon, authenticated;
grant select, insert, update on finanza_core.product_tour_completion to authenticated;
commit;
