-- Requiere 035_admin_suscripciones.sql. Solo el administrador accede a las fotos de perfil.
create or replace function finanza_core.admin_google_avatars() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare result jsonb;
begin
  if finanza_core.is_subscription_admin() is not true then
    raise exception 'Acceso denegado';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('user_id', u.id, 'avatar_url', u.raw_user_meta_data->>'avatar_url')), '[]'::jsonb)
  into result from auth.users u
  where u.email_confirmed_at is not null
    and u.raw_user_meta_data->>'avatar_url' ~ '^https://([a-zA-Z0-9-]+[.])*googleusercontent[.]com(/|$)';
  return result;
end $$;
revoke all on function finanza_core.admin_google_avatars() from public, anon;
grant execute on function finanza_core.admin_google_avatars() to authenticated;
