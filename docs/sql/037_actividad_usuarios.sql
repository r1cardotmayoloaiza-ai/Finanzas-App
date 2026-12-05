-- Registra únicamente la última actividad en FINANZA, sin datos financieros.
create table if not exists finanza_core.user_activity (
  user_id uuid primary key references auth.users(id) on delete cascade,
  last_seen_at timestamptz not null default now()
);
alter table finanza_core.user_activity enable row level security;
revoke all on finanza_core.user_activity from public, anon, authenticated;

create or replace function finanza_core.touch_user_activity() returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Acceso denegado'; end if;
  insert into finanza_core.user_activity (user_id,last_seen_at) values (uid,now())
  on conflict (user_id) do update set last_seen_at = now()
  where finanza_core.user_activity.last_seen_at < now() - interval '1 minute';
end $$;

create or replace function finanza_core.admin_user_activity() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare result jsonb;
begin
  if not finanza_core.is_subscription_admin() then raise exception 'Acceso denegado'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('user_id',a.user_id,'last_seen_at',a.last_seen_at)), '[]'::jsonb)
    into result from finanza_core.user_activity a;
  return result;
end $$;
revoke all on function finanza_core.touch_user_activity(), finanza_core.admin_user_activity() from public, anon;
grant execute on function finanza_core.touch_user_activity(), finanza_core.admin_user_activity() to authenticated;
