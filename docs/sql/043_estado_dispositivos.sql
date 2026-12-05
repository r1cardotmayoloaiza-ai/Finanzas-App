begin;

-- Solo confirma que la app se abrió instalada; no permite detectar desinstalaciones.
create table if not exists finanza_core.installed_app_activity (
  user_id uuid primary key references auth.users(id) on delete cascade,
  last_opened_at timestamptz not null default now()
);
alter table finanza_core.installed_app_activity enable row level security;
revoke all on finanza_core.installed_app_activity from public, anon, authenticated;

create or replace function finanza_core.record_installed_app_open() returns void
language plpgsql security definer set search_path = pg_catalog, finanza_core, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'Acceso denegado' using errcode='42501'; end if;
  insert into finanza_core.installed_app_activity(user_id,last_opened_at) values(auth.uid(),now())
  on conflict(user_id) do update set last_opened_at=excluded.last_opened_at;
end $$;

create or replace function finanza_core.admin_device_status(p_user uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, finanza_core, pg_temp as $$
begin
  if finanza_core.is_subscription_admin() is not true then raise exception 'Acceso denegado' using errcode='42501'; end if;
  return (select jsonb_build_object(
    'user_id', u.id,
    'installed_last_opened_at', i.last_opened_at,
    'push_devices', (select count(*) from finanza_core.push_subscriptions p where p.owner_id=u.id),
    'daily_devices', (select count(*) from finanza_core.push_subscriptions p where p.owner_id=u.id and p.daily_reminders)
  ) from auth.users u left join finanza_core.installed_app_activity i on i.user_id=u.id where u.id=p_user);
end $$;
revoke all on function finanza_core.record_installed_app_open(), finanza_core.admin_device_status(uuid) from public, anon;
grant execute on function finanza_core.record_installed_app_open(), finanza_core.admin_device_status(uuid) to authenticated;
commit;
