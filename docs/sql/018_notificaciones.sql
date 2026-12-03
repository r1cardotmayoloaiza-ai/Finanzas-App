-- Instalación aditiva: solo el servidor con service_role puede leer o escribir suscripciones.
begin;
create table finanza_core.push_subscriptions (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references auth.users(id) on delete cascade,
 endpoint text not null unique check(length(endpoint) between 1 and 2048), p256dh text not null check(length(p256dh) between 1 and 256),
 auth_key text not null check(length(auth_key) between 1 and 256), created_at timestamptz not null default now()
);
create table finanza_core.push_delivery_attempts (
 subscription_id uuid not null references finanza_core.push_subscriptions(id) on delete cascade,
 payment_id uuid not null references finanza_core.scheduled_payments(id) on delete cascade,
 due_on date not null, reminder_offset smallint not null check(reminder_offset in (-5,-2,-1,0,1)),
 status text not null check(status in ('sending','sent','failed')), locked_until timestamptz not null default now(),
 updated_at timestamptz not null default now(), primary key(subscription_id,payment_id,due_on,reminder_offset)
);
alter table finanza_core.push_subscriptions enable row level security;
alter table finanza_core.push_delivery_attempts enable row level security;
revoke all on finanza_core.push_subscriptions,finanza_core.push_delivery_attempts from public,anon,authenticated;
grant usage on schema finanza_core to service_role;
grant select on finanza_core.scheduled_payments,finanza_core.scheduled_payment_occurrences to service_role;
grant select,insert,update,delete on finanza_core.push_subscriptions,finanza_core.push_delivery_attempts to service_role;
create function finanza_core.claim_push_delivery(p_subscription uuid,p_payment uuid,p_due date,p_offset smallint) returns boolean
language plpgsql security definer set search_path=pg_catalog,finanza_core,pg_temp as $$
begin
 insert into finanza_core.push_delivery_attempts(subscription_id,payment_id,due_on,reminder_offset,status,locked_until)
 values(p_subscription,p_payment,p_due,p_offset,'sending',now()+interval '5 minutes')
 on conflict(subscription_id,payment_id,due_on,reminder_offset) do update
 set status='sending',locked_until=now()+interval '5 minutes',updated_at=now()
 where push_delivery_attempts.status<>'sent' and push_delivery_attempts.locked_until<now();
 return found;
end $$;
revoke all on function finanza_core.claim_push_delivery(uuid,uuid,date,smallint) from public,anon,authenticated;
grant execute on function finanza_core.claim_push_delivery(uuid,uuid,date,smallint) to service_role;
commit;
