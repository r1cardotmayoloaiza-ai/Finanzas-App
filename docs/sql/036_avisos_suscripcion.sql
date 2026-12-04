begin;
-- Requiere 034 y 035. Los avisos son declaraciones, no pagos confirmados.
create table if not exists finanza_core.subscription_payment_reports (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete restrict,
 payer_name text not null check(length(btrim(payer_name)) between 2 and 120),
 payer_phone text not null check(length(btrim(payer_phone)) between 7 and 30),
 reference text not null check(length(btrim(reference)) between 3 and 120),
 paid_on date not null, plan_months integer not null check(plan_months in (1,6,12)),
 amount_cop integer not null check(amount_cop=plan_months*20000),
 status text not null default 'pending' check(status in ('pending','confirmed','rejected')),
 created_at timestamptz not null default now(), reviewed_at timestamptz,
 reviewed_by uuid references auth.users(id) on delete restrict
);
create unique index if not exists subscription_one_pending_report on finanza_core.subscription_payment_reports(user_id) where status='pending';
alter table finanza_core.subscription_payment_reports enable row level security;
revoke all on finanza_core.subscription_payment_reports from public,anon,authenticated;

create or replace function finanza_core.report_subscription_payment(p_name text,p_phone text,p_reference text,p_paid_on date,p_months integer) returns jsonb
language plpgsql security definer set search_path=pg_catalog,finanza_core,auth,pg_temp as $$
declare uid uuid:=auth.uid(); result_id uuid;
begin
 if uid is null then raise exception 'Autenticación requerida'; end if;
 if p_name is null or length(btrim(p_name)) not between 2 and 120 or p_phone is null or length(btrim(p_phone)) not between 7 and 30 or p_reference is null or length(btrim(p_reference)) not between 3 and 120 or p_months is null or p_months not in (1,6,12) or p_paid_on is null or p_paid_on>(now() at time zone 'America/Bogota')::date then raise exception 'Revisa los datos del pago'; end if;
 perform pg_advisory_xact_lock(hashtextextended(uid::text,0));
 select id into result_id from finanza_core.subscription_payment_reports where user_id=uid and status='pending';
 if result_id is not null then raise exception 'Ya tienes un aviso pendiente de revisión'; end if;
 insert into finanza_core.subscription_payment_reports(user_id,payer_name,payer_phone,reference,paid_on,plan_months,amount_cop) values(uid,btrim(p_name),btrim(p_phone),btrim(p_reference),p_paid_on,p_months,p_months*20000) returning id into result_id;
 return jsonb_build_object('id',result_id,'status','pending');
end $$;

-- Obliga a revisar el aviso pendiente, también si se intenta registrar un pago directo.
create or replace function finanza_core.guard_subscription_payment_report() returns trigger
language plpgsql security definer set search_path=pg_catalog,finanza_core,pg_temp as $$
begin
 if exists(select 1 from finanza_core.subscription_payment_reports where user_id=new.user_id and status='pending' and id<>new.request_id) then raise exception 'Revisa primero el aviso de pago pendiente'; end if;
 return new;
end $$;
drop trigger if exists subscription_payment_report_guard on finanza_core.subscription_payments;
create trigger subscription_payment_report_guard before insert on finanza_core.subscription_payments for each row execute function finanza_core.guard_subscription_payment_report();
revoke all on function finanza_core.guard_subscription_payment_report() from public,anon,authenticated;

create or replace function finanza_core.my_subscription() returns jsonb
language plpgsql security definer set search_path=pg_catalog,finanza_core,auth,pg_temp as $$
declare uid uuid:=auth.uid(); activated timestamptz; launch_at timestamptz; trial_at timestamptz; end_trial timestamptz; paid_to timestamptz; months integer; ends_at timestamptz; state text; blocked boolean; report_state text; report_id uuid; report_reviewed timestamptz; days_left integer; cutoff timestamptz;
begin
 if uid is null then raise exception 'Autenticación requerida'; end if;
 select coalesce(email_confirmed_at,created_at) into activated from auth.users where id=uid;
 select launched_at into launch_at from finanza_core.subscription_settings where id=true;
 if activated is null or launch_at is null then raise exception 'No se pudo consultar la suscripción'; end if;
 trial_at:=greatest(activated,launch_at); end_trial:=trial_at+interval '1 month';
 select paid_until,plan_months,suspended into paid_to,months,blocked from finanza_core.subscriptions where user_id=uid;
 ends_at:=greatest(end_trial,coalesce(paid_to,end_trial));
 select status,id,reviewed_at into report_state,report_id,report_reviewed from finanza_core.subscription_payment_reports where user_id=uid order by created_at desc limit 1;
 if report_state='rejected' and exists(select 1 from finanza_core.subscription_payments where user_id=uid and created_at>report_reviewed) then report_state:=null; report_id:=null; end if;
 cutoff:=(((ends_at at time zone 'America/Bogota')::date+1)::timestamp at time zone 'America/Bogota');
 days_left:=(ends_at at time zone 'America/Bogota')::date-(now() at time zone 'America/Bogota')::date;
 if blocked then state:='expired';
 elsif report_state='pending' then state:='pending';
 elsif now()<cutoff and paid_to is not null and paid_to> end_trial then state:='active';
 elsif now()<cutoff then state:='trial';
 else state:='expired'; end if;
 return jsonb_build_object('status',state,'trial_starts_at',trial_at,'trial_ends_at',end_trial,'expires_at',ends_at,'access_until',cutoff,'plan_months',months,'days_remaining',greatest(0,days_left),'report_status',report_state,'report_id',report_id);
end $$;

create or replace function finanza_core.admin_pending_payment_reports() returns jsonb
language plpgsql security definer set search_path=pg_catalog,finanza_core,auth,pg_temp as $$
declare result jsonb;
begin
 if not finanza_core.is_subscription_admin() then raise exception 'Acceso denegado'; end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'user_id',r.user_id,'email',u.email,'payer_name',r.payer_name,'payer_phone',r.payer_phone,'reference',r.reference,'paid_on',r.paid_on,'plan_months',r.plan_months,'amount_cop',r.amount_cop,'created_at',r.created_at) order by r.created_at),'[]'::jsonb) into result from finanza_core.subscription_payment_reports r join auth.users u on u.id=r.user_id where r.status='pending';
 return result;
end $$;

create or replace function finanza_core.admin_review_payment_report(p_report uuid,p_confirm boolean) returns jsonb
language plpgsql security definer set search_path=pg_catalog,finanza_core,auth,pg_temp as $$
declare r finanza_core.subscription_payment_reports%rowtype; result jsonb;
begin
 if not finanza_core.is_subscription_admin() then raise exception 'Acceso denegado'; end if;
 if p_report is null or p_confirm is null then raise exception 'Datos inválidos'; end if;
 select * into r from finanza_core.subscription_payment_reports where id=p_report for update;
 if not found then raise exception 'Aviso no encontrado'; end if;
 if r.status<>'pending' then raise exception 'Este aviso ya fue revisado'; end if;
 if p_confirm then
  result:=finanza_core.admin_record_subscription_payment(r.user_id,r.plan_months,r.amount_cop,r.paid_on,r.id);
  update finanza_core.subscription_payment_reports set status='confirmed',reviewed_at=now(),reviewed_by=auth.uid() where id=r.id;
 else
  update finanza_core.subscription_payment_reports set status='rejected',reviewed_at=now(),reviewed_by=auth.uid() where id=r.id;
  result:=jsonb_build_object('ok',true);
 end if;
 return result;
end $$;

create table if not exists finanza_core.subscription_reminder_attempts (
 subscription_id uuid not null references finanza_core.push_subscriptions(id) on delete cascade,
 reminder_date date not null, status text not null check(status in ('sending','sent','failed')),
 locked_until timestamptz not null default now(),updated_at timestamptz not null default now(),
 primary key(subscription_id,reminder_date)
);
alter table finanza_core.subscription_reminder_attempts enable row level security;
revoke all on finanza_core.subscription_reminder_attempts from public,anon,authenticated;
grant select,insert,update,delete on finanza_core.subscription_reminder_attempts to service_role;

create or replace function finanza_core.subscription_reminder_candidates() returns table(id uuid,endpoint text,p256dh text,auth_key text,days_left integer)
language sql stable security definer set search_path=pg_catalog,finanza_core,auth,pg_temp as $$
 select ps.id,ps.endpoint,ps.p256dh,ps.auth_key,((greatest(greatest(coalesce(u.email_confirmed_at,u.created_at),st.launched_at)+interval '1 month',coalesce(s.paid_until,'-infinity'::timestamptz)) at time zone 'America/Bogota')::date-(now() at time zone 'America/Bogota')::date)::integer
 from finanza_core.push_subscriptions ps join auth.users u on u.id=ps.owner_id cross join finanza_core.subscription_settings st left join finanza_core.subscriptions s on s.user_id=u.id
 where st.id=true and u.email_confirmed_at is not null and not exists(select 1 from finanza_core.subscription_payment_reports r where r.user_id=u.id and r.status='pending')
 and (((greatest(greatest(coalesce(u.email_confirmed_at,u.created_at),st.launched_at)+interval '1 month',coalesce(s.paid_until,'-infinity'::timestamptz)) at time zone 'America/Bogota')::date-(now() at time zone 'America/Bogota')::date) in (3,2,0) or ((greatest(greatest(coalesce(u.email_confirmed_at,u.created_at),st.launched_at)+interval '1 month',coalesce(s.paid_until,'-infinity'::timestamptz)) at time zone 'America/Bogota')::date<(now() at time zone 'America/Bogota')::date))
$$;
create or replace function finanza_core.claim_subscription_reminder(p_subscription uuid,p_date date) returns boolean
language plpgsql security definer set search_path=pg_catalog,finanza_core,pg_temp as $$
begin
 insert into finanza_core.subscription_reminder_attempts(subscription_id,reminder_date,status,locked_until) values(p_subscription,p_date,'sending',now()+interval '5 minutes')
 on conflict(subscription_id,reminder_date) do update set status='sending',locked_until=now()+interval '5 minutes',updated_at=now() where subscription_reminder_attempts.status<>'sent' and subscription_reminder_attempts.locked_until<now();
 return found;
end $$;
revoke all on function finanza_core.report_subscription_payment(text,text,text,date,integer),finanza_core.admin_pending_payment_reports(),finanza_core.admin_review_payment_report(uuid,boolean) from public,anon;
grant execute on function finanza_core.report_subscription_payment(text,text,text,date,integer),finanza_core.admin_pending_payment_reports(),finanza_core.admin_review_payment_report(uuid,boolean) to authenticated;
revoke all on function finanza_core.subscription_reminder_candidates(),finanza_core.claim_subscription_reminder(uuid,date) from public,anon,authenticated;
grant execute on function finanza_core.subscription_reminder_candidates(),finanza_core.claim_subscription_reminder(uuid,date) to service_role;
commit;
