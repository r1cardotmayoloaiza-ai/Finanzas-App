begin;
-- Requiere haber ejecutado 034_suscripciones.sql.
create table if not exists finanza_core.subscription_admins (
 user_id uuid primary key references auth.users(id) on delete cascade,
 created_at timestamptz not null default now()
);
create table if not exists finanza_core.subscription_payments (
 id uuid primary key default gen_random_uuid(),
 request_id uuid not null unique,
 user_id uuid not null references auth.users(id) on delete restrict,
 recorded_by uuid not null references auth.users(id) on delete restrict,
 plan_months integer not null check (plan_months in (1,6,12)),
 amount_cop integer not null check (amount_cop > 0 and amount_cop <= 900000000),
 paid_on date not null,
 previous_until timestamptz,
 access_until timestamptz not null,
 created_at timestamptz not null default now()
);
create table if not exists finanza_core.subscription_admin_events (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete restrict,
 recorded_by uuid not null references auth.users(id) on delete restrict,
 action text not null check(action in ('suspended','reactivated')),
 created_at timestamptz not null default now()
);
alter table finanza_core.subscriptions add column if not exists suspended boolean not null default false;
alter table finanza_core.subscription_admins enable row level security;
alter table finanza_core.subscription_payments enable row level security;
alter table finanza_core.subscription_admin_events enable row level security;
revoke all on finanza_core.subscription_admins, finanza_core.subscription_payments, finanza_core.subscription_admin_events from public, anon, authenticated;

do $$ declare admin_id uuid; begin
 select id into admin_id from auth.users where lower(email)='ricardotamayoloaiza@gmail.com' and email_confirmed_at is not null;
 if admin_id is null then raise exception 'No existe la cuenta administradora confirmada. Inicia sesión y confirma el correo antes de ejecutar este SQL.'; end if;
 insert into finanza_core.subscription_admins(user_id) values(admin_id) on conflict do nothing;
end $$;

create or replace function finanza_core.is_subscription_admin() returns boolean
language sql stable security definer set search_path=pg_catalog,finanza_core,auth,pg_temp as $$
 select auth.uid() is not null and exists(select 1 from finanza_core.subscription_admins where user_id=auth.uid());
$$;

create or replace function finanza_core.my_subscription() returns jsonb
language plpgsql security definer set search_path=pg_catalog,finanza_core,auth,pg_temp as $$
declare uid uuid:=auth.uid(); activated timestamptz; launch_at timestamptz; trial_at timestamptz; end_trial timestamptz; paid_to timestamptz; months integer; ends_at timestamptz; state text; blocked boolean;
begin
 if uid is null then raise exception 'Autenticación requerida'; end if;
 select coalesce(email_confirmed_at,created_at) into activated from auth.users where id=uid;
 select launched_at into launch_at from finanza_core.subscription_settings where id=true;
 if activated is null or launch_at is null then raise exception 'No se pudo consultar la suscripción'; end if;
 trial_at:=greatest(activated,launch_at); end_trial:=trial_at+interval '1 month';
 select paid_until,plan_months,suspended into paid_to,months,blocked from finanza_core.subscriptions where user_id=uid;
 if blocked then state:='expired'; ends_at:=greatest(end_trial,coalesce(paid_to,end_trial));
 elsif paid_to is not null and paid_to>now() then state:='active'; ends_at:=paid_to;
 elsif end_trial>now() then state:='trial'; ends_at:=end_trial;
 else state:='expired'; ends_at:=greatest(end_trial,coalesce(paid_to,end_trial)); end if;
 return jsonb_build_object('status',state,'trial_starts_at',trial_at,'trial_ends_at',end_trial,'expires_at',ends_at,'plan_months',months,'days_remaining',greatest(0,ceil(extract(epoch from (ends_at-now()))/86400)::integer));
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
  'paid_until',s.paid_until,'plan_months',s.plan_months,'suspended',coalesce(s.suspended,false),
  'status',case when s.suspended then 'suspended' when s.paid_until>now() then 'active' when greatest(coalesce(u.email_confirmed_at,u.created_at),launch_at)+interval '1 month'>now() then 'trial' else 'expired' end,
  'last_payment',p.last_payment,'payment_count',coalesce(p.payment_count,0)
 ) order by u.created_at desc),'[]'::jsonb) into result
 from auth.users u left join finanza_core.subscriptions s on s.user_id=u.id
 left join lateral (select count(*) as payment_count,(array_agg(jsonb_build_object('paid_on',paid_on,'amount_cop',amount_cop,'plan_months',plan_months,'access_until',access_until,'created_at',created_at) order by created_at desc))[1] as last_payment from finanza_core.subscription_payments where user_id=u.id) p on true
 where u.email_confirmed_at is not null;
 return result;
end $$;

create or replace function finanza_core.admin_subscription_history(p_user uuid) returns jsonb
language plpgsql security definer set search_path=pg_catalog,finanza_core,auth,pg_temp as $$
declare result jsonb;
begin
 if not finanza_core.is_subscription_admin() then raise exception 'Acceso denegado'; end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',id,'paid_on',paid_on,'amount_cop',amount_cop,'plan_months',plan_months,'access_until',access_until,'created_at',created_at) order by created_at desc),'[]'::jsonb) into result from finanza_core.subscription_payments where user_id=p_user;
 return result;
end $$;

create or replace function finanza_core.admin_record_subscription_payment(p_user uuid,p_months integer,p_amount integer,p_paid_on date,p_request uuid) returns jsonb
language plpgsql security definer set search_path=pg_catalog,finanza_core,auth,pg_temp as $$
declare existing finanza_core.subscription_payments%rowtype; prior timestamptz; trial_end timestamptz; next_end timestamptz;
begin
 if not finanza_core.is_subscription_admin() then raise exception 'Acceso denegado'; end if;
 if p_user is null or p_request is null or p_months not in (1,6,12) or p_amount is null or p_amount<=0 or p_amount>900000000 or p_paid_on is null or p_paid_on>(now() at time zone 'America/Bogota')::date then raise exception 'Datos de pago inválidos'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_user::text,0));
 select * into existing from finanza_core.subscription_payments where request_id=p_request;
 if found then
  if existing.user_id<>p_user or existing.plan_months<>p_months or existing.amount_cop<>p_amount or existing.paid_on<>p_paid_on then raise exception 'Solicitud duplicada con datos diferentes'; end if;
  return jsonb_build_object('ok',true,'access_until',existing.access_until);
 end if;
 select greatest(coalesce(u.email_confirmed_at,u.created_at),st.launched_at)+interval '1 month' into trial_end from auth.users u cross join finanza_core.subscription_settings st where u.id=p_user and u.email_confirmed_at is not null and st.id=true;
 if trial_end is null then raise exception 'Usuario no encontrado'; end if;
 select paid_until into prior from finanza_core.subscriptions where user_id=p_user;
 next_end:=greatest(now(),trial_end,coalesce(prior,trial_end))+make_interval(months=>p_months);
 insert into finanza_core.subscriptions(user_id,paid_until,plan_months,suspended,updated_at) values(p_user,next_end,p_months,false,now())
 on conflict(user_id) do update set paid_until=excluded.paid_until,plan_months=excluded.plan_months,suspended=false,updated_at=now();
 insert into finanza_core.subscription_payments(request_id,user_id,recorded_by,plan_months,amount_cop,paid_on,previous_until,access_until) values(p_request,p_user,auth.uid(),p_months,p_amount,p_paid_on,prior,next_end);
 return jsonb_build_object('ok',true,'access_until',next_end);
end $$;

create or replace function finanza_core.admin_set_subscription_suspended(p_user uuid,p_suspended boolean) returns void
language plpgsql security definer set search_path=pg_catalog,finanza_core,auth,pg_temp as $$
begin
 if not finanza_core.is_subscription_admin() then raise exception 'Acceso denegado'; end if;
 if p_user is null or p_suspended is null or not exists(select 1 from auth.users where id=p_user and email_confirmed_at is not null) then raise exception 'Usuario no encontrado'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_user::text,0));
 insert into finanza_core.subscriptions(user_id,suspended,updated_at) values(p_user,p_suspended,now()) on conflict(user_id) do update set suspended=excluded.suspended,updated_at=now();
 insert into finanza_core.subscription_admin_events(user_id,recorded_by,action) values(p_user,auth.uid(),case when p_suspended then 'suspended' else 'reactivated' end);
end $$;
revoke all on function finanza_core.is_subscription_admin(), finanza_core.admin_subscription_list(), finanza_core.admin_subscription_history(uuid), finanza_core.admin_record_subscription_payment(uuid,integer,integer,date,uuid), finanza_core.admin_set_subscription_suspended(uuid,boolean) from public,anon;
grant execute on function finanza_core.is_subscription_admin(), finanza_core.admin_subscription_list(), finanza_core.admin_subscription_history(uuid), finanza_core.admin_record_subscription_payment(uuid,integer,integer,date,uuid), finanza_core.admin_set_subscription_suspended(uuid,boolean) to authenticated;
commit;
