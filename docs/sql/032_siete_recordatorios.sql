begin;
alter table finanza_core.push_subscriptions add column if not exists daily_reminders boolean not null default false;
create table if not exists finanza_core.daily_push_attempts (
 subscription_id uuid not null references finanza_core.push_subscriptions(id) on delete cascade,
 reminder_date date not null,
 status text not null check(status in ('sending','sent','failed')),
 locked_until timestamptz not null default now(), updated_at timestamptz not null default now(),
 primary key(subscription_id,reminder_date)
);
alter table finanza_core.daily_push_attempts add column if not exists slot text not null default 'midday';
alter table finanza_core.daily_push_attempts drop constraint if exists daily_push_attempts_slot_check;
alter table finanza_core.daily_push_attempts add constraint daily_push_attempts_slot_check check(slot in ('morning','midmorning','midday','afternoon','lateafternoon','evening','night'));
alter table finanza_core.daily_push_attempts drop constraint if exists daily_push_attempts_pkey;
alter table finanza_core.daily_push_attempts add primary key(subscription_id,reminder_date,slot);
alter table finanza_core.daily_push_attempts enable row level security;
revoke all on finanza_core.daily_push_attempts from public,anon,authenticated;
grant select,insert,update,delete on finanza_core.daily_push_attempts to service_role;
create or replace function finanza_core.claim_daily_push(p_subscription uuid,p_date date,p_slot text) returns boolean
language plpgsql security definer set search_path=pg_catalog,finanza_core,pg_temp as $$
begin
 insert into finanza_core.daily_push_attempts(subscription_id,reminder_date,slot,status,locked_until)
 values(p_subscription,p_date,p_slot,'sending',now()+interval '5 minutes')
 on conflict(subscription_id,reminder_date,slot) do update
 set status='sending',locked_until=now()+interval '5 minutes',updated_at=now()
 where daily_push_attempts.status<>'sent' and daily_push_attempts.locked_until<now();
 return found;
end $$;
revoke all on function finanza_core.claim_daily_push(uuid,date,text) from public,anon,authenticated;
grant execute on function finanza_core.claim_daily_push(uuid,date,text) to service_role;
create or replace function finanza_core.claim_daily_push(p_subscription uuid,p_date date) returns boolean
language sql security definer set search_path=pg_catalog,finanza_core,pg_temp as $$
 select finanza_core.claim_daily_push(p_subscription,p_date,'midday');
$$;
revoke all on function finanza_core.claim_daily_push(uuid,date) from public,anon,authenticated;
grant execute on function finanza_core.claim_daily_push(uuid,date) to service_role;
commit;
