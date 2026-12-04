begin;
-- Ejecuta este script al activar la función: este instante inicia la prueba para cuentas existentes.
create table if not exists finanza_core.subscription_settings (
 id boolean primary key default true check (id),
 launched_at timestamptz not null default now()
);
insert into finanza_core.subscription_settings(id) values(true) on conflict(id) do nothing;
create table if not exists finanza_core.subscriptions (
 user_id uuid primary key references auth.users(id) on delete cascade,
 paid_until timestamptz,
 plan_months integer check(plan_months in (1,6,12)),
 updated_at timestamptz not null default now()
);
alter table finanza_core.subscription_settings enable row level security;
alter table finanza_core.subscriptions enable row level security;
revoke all on finanza_core.subscription_settings, finanza_core.subscriptions from public, anon, authenticated;

create or replace function finanza_core.my_subscription()
returns jsonb language plpgsql security definer
set search_path = pg_catalog, finanza_core, auth, pg_temp as $$
declare
 uid uuid := auth.uid(); activated timestamptz; launch_at timestamptz; trial_at timestamptz;
 end_trial timestamptz; paid_to timestamptz; months integer; ends_at timestamptz; state text;
begin
 if uid is null then raise exception 'Autenticación requerida'; end if;
 select coalesce(email_confirmed_at,created_at) into activated from auth.users where id=uid;
 select launched_at into launch_at from finanza_core.subscription_settings where id=true;
 if activated is null or launch_at is null then raise exception 'No se pudo consultar la suscripción'; end if;
 trial_at := greatest(activated,launch_at);
 end_trial := trial_at + interval '1 month';
 select paid_until,plan_months into paid_to,months from finanza_core.subscriptions where user_id=uid;
 if paid_to is not null and paid_to > now() then state:='active'; ends_at:=paid_to;
 elsif end_trial > now() then state:='trial'; ends_at:=end_trial;
 else state:='expired'; ends_at:=greatest(end_trial,coalesce(paid_to,end_trial)); end if;
 return jsonb_build_object('status',state,'trial_starts_at',trial_at,'trial_ends_at',end_trial,
   'expires_at',ends_at,'plan_months',months,
   'days_remaining',greatest(0,ceil(extract(epoch from (ends_at-now()))/86400)::integer));
end $$;
revoke all on function finanza_core.my_subscription() from public, anon;
grant execute on function finanza_core.my_subscription() to authenticated;
commit;
