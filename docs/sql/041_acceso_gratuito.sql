begin;
-- Requiere las actualizaciones 034 a 036. No modifica pagos ni fechas existentes.
alter table finanza_core.subscriptions add column if not exists free_access boolean not null default false;
create table if not exists finanza_core.subscription_free_access_events (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 recorded_by uuid not null references auth.users(id) on delete restrict,
 enabled boolean not null,
 created_at timestamptz not null default now()
);
alter table finanza_core.subscription_free_access_events enable row level security;
revoke all on finanza_core.subscription_free_access_events from public,anon,authenticated;

create or replace function finanza_core.admin_set_free_access(p_user uuid,p_enabled boolean) returns void
language plpgsql security definer set search_path=pg_catalog,finanza_core,auth,pg_temp as $$
begin
 if not finanza_core.is_subscription_admin() then raise exception 'Acceso denegado'; end if;
 if p_user is null or p_enabled is null or not exists(select 1 from auth.users where id=p_user and email_confirmed_at is not null) then raise exception 'Usuario no encontrado'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_user::text,0));
 insert into finanza_core.subscriptions(user_id,free_access,suspended,updated_at) values(p_user,p_enabled,false,now())
 on conflict(user_id) do update set free_access=excluded.free_access,suspended=case when excluded.free_access then false else finanza_core.subscriptions.suspended end,updated_at=now();
 insert into finanza_core.subscription_free_access_events(user_id,recorded_by,enabled) values(p_user,auth.uid(),p_enabled);
end $$;
revoke all on function finanza_core.admin_set_free_access(uuid,boolean) from public,anon;
grant execute on function finanza_core.admin_set_free_access(uuid,boolean) to authenticated;

create or replace function finanza_core.my_subscription() returns jsonb
language plpgsql security definer set search_path=pg_catalog,finanza_core,auth,pg_temp as $$
declare uid uuid:=auth.uid(); activated timestamptz; launch_at timestamptz; trial_at timestamptz; end_trial timestamptz; paid_to timestamptz; months integer; ends_at timestamptz; state text; blocked boolean; courtesy boolean; report_state text; report_id uuid; report_reviewed timestamptz; days_left integer; cutoff timestamptz;
begin
 if uid is null then raise exception 'Autenticación requerida'; end if;
 select coalesce(email_confirmed_at,created_at) into activated from auth.users where id=uid;
 select launched_at into launch_at from finanza_core.subscription_settings where id=true;
 if activated is null or launch_at is null then raise exception 'No se pudo consultar la suscripción'; end if;
 trial_at:=greatest(activated,launch_at); end_trial:=trial_at+interval '1 month';
 select paid_until,plan_months,suspended,free_access into paid_to,months,blocked,courtesy from finanza_core.subscriptions where user_id=uid;
 ends_at:=greatest(end_trial,coalesce(paid_to,end_trial));
 select status,id,reviewed_at into report_state,report_id,report_reviewed from finanza_core.subscription_payment_reports where user_id=uid order by created_at desc limit 1;
 if report_state='rejected' and exists(select 1 from finanza_core.subscription_payments where user_id=uid and created_at>report_reviewed) then report_state:=null; report_id:=null; end if;
 cutoff:=(((ends_at at time zone 'America/Bogota')::date+1)::timestamp at time zone 'America/Bogota');
 days_left:=(ends_at at time zone 'America/Bogota')::date-(now() at time zone 'America/Bogota')::date;
 if coalesce(courtesy,false) then state:='free';
 elsif blocked then state:='expired';
 elsif report_state='pending' then state:='pending';
 elsif now()<cutoff and paid_to is not null and paid_to> end_trial then state:='active';
 elsif now()<cutoff then state:='trial';
 else state:='expired'; end if;
 return jsonb_build_object('status',state,'trial_starts_at',trial_at,'trial_ends_at',end_trial,'expires_at',ends_at,'access_until',cutoff,'plan_months',months,'days_remaining',greatest(0,days_left),'report_status',report_state,'report_id',report_id);
end $$;

create or replace function finanza_core.admin_subscription_list() returns jsonb
language plpgsql security definer set search_path=pg_catalog,finanza_core,auth,pg_temp as $$
declare result jsonb; launch_at timestamptz;
begin
 if not finanza_core.is_subscription_admin() then raise exception 'Acceso denegado'; end if;
 select launched_at into launch_at from finanza_core.subscription_settings where id=true;
 if launch_at is null then raise exception 'Suscripciones no configuradas'; end if;
 select coalesce(jsonb_agg(jsonb_build_object(
  'id',u.id,'email',u.email,'name',coalesce(nullif(u.raw_user_meta_data->>'full_name',''),nullif(trim(concat_ws(' ',u.raw_user_meta_data->>'first_name',u.raw_user_meta_data->>'last_name')),''),''),
  'registered_at',u.created_at,'trial_ends_at',greatest(coalesce(u.email_confirmed_at,u.created_at),launch_at)+interval '1 month',
  'paid_until',s.paid_until,'plan_months',s.plan_months,'suspended',coalesce(s.suspended,false),'free_access',coalesce(s.free_access,false),
  'status',case when s.free_access then 'free' when s.suspended then 'suspended' when s.paid_until>now() then 'active' when greatest(coalesce(u.email_confirmed_at,u.created_at),launch_at)+interval '1 month'>now() then 'trial' else 'expired' end,
  'last_payment',p.last_payment,'payment_count',coalesce(p.payment_count,0)
 ) order by u.created_at desc),'[]'::jsonb) into result
 from auth.users u left join finanza_core.subscriptions s on s.user_id=u.id
 left join lateral (select count(*) as payment_count,(array_agg(jsonb_build_object('paid_on',paid_on,'amount_cop',amount_cop,'plan_months',plan_months,'access_until',access_until,'created_at',created_at) order by created_at desc))[1] as last_payment from finanza_core.subscription_payments where user_id=u.id) p on true
 where u.email_confirmed_at is not null;
 return result;
end $$;

create or replace function finanza_core.subscription_reminder_candidates() returns table(id uuid,endpoint text,p256dh text,auth_key text,days_left integer)
language sql stable security definer set search_path=pg_catalog,finanza_core,auth,pg_temp as $$
 select ps.id,ps.endpoint,ps.p256dh,ps.auth_key,((greatest(greatest(coalesce(u.email_confirmed_at,u.created_at),st.launched_at)+interval '1 month',coalesce(s.paid_until,'-infinity'::timestamptz)) at time zone 'America/Bogota')::date-(now() at time zone 'America/Bogota')::date)::integer
 from finanza_core.push_subscriptions ps join auth.users u on u.id=ps.owner_id cross join finanza_core.subscription_settings st left join finanza_core.subscriptions s on s.user_id=u.id
 where st.id=true and not coalesce(s.free_access,false) and u.email_confirmed_at is not null and not exists(select 1 from finanza_core.subscription_payment_reports r where r.user_id=u.id and r.status='pending')
 and (((greatest(greatest(coalesce(u.email_confirmed_at,u.created_at),st.launched_at)+interval '1 month',coalesce(s.paid_until,'-infinity'::timestamptz)) at time zone 'America/Bogota')::date-(now() at time zone 'America/Bogota')::date) in (3,2,0) or ((greatest(greatest(coalesce(u.email_confirmed_at,u.created_at),st.launched_at)+interval '1 month',coalesce(s.paid_until,'-infinity'::timestamptz)) at time zone 'America/Bogota')::date<(now() at time zone 'America/Bogota')::date))
$$;
commit;
