begin;
alter table finanza_core.push_subscriptions add column daily_reminders boolean not null default false;
create table finanza_core.daily_push_attempts (
 subscription_id uuid not null references finanza_core.push_subscriptions(id) on delete cascade,
 reminder_date date not null,
 status text not null check(status in ('sending','sent','failed')),
 locked_until timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 primary key(subscription_id,reminder_date)
);
alter table finanza_core.daily_push_attempts enable row level security;
revoke all on finanza_core.daily_push_attempts from public,anon,authenticated;
grant select,insert,update,delete on finanza_core.daily_push_attempts to service_role;
create function finanza_core.claim_daily_push(p_subscription uuid,p_date date) returns boolean
language plpgsql security definer set search_path=pg_catalog,finanza_core,pg_temp as $$
begin
 insert into finanza_core.daily_push_attempts(subscription_id,reminder_date,status,locked_until)
 values(p_subscription,p_date,'sending',now()+interval '5 minutes')
 on conflict(subscription_id,reminder_date) do update
 set status='sending',locked_until=now()+interval '5 minutes',updated_at=now()
 where daily_push_attempts.status<>'sent' and daily_push_attempts.locked_until<now();
 return found;
end $$;
revoke all on function finanza_core.claim_daily_push(uuid,date) from public,anon,authenticated;
grant execute on function finanza_core.claim_daily_push(uuid,date) to service_role;
commit;
