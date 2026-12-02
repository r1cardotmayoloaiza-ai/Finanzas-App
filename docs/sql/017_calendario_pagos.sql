-- Instalación aditiva. Los pagos programados son recordatorios; no crean movimientos.
begin;
create table finanza_core.scheduled_payments (
 id uuid primary key, workspace_id uuid not null, owner_id uuid not null,
 title text not null check(length(btrim(title)) between 1 and 120),
 amount_cop bigint not null check(amount_cop between 1 and 9000000000000),
 starts_on date not null, frequency text not null check(frequency in ('once','monthly')),
 archived boolean not null default false, created_at timestamptz not null default now(),
 unique(id,workspace_id,owner_id),
 foreign key(workspace_id,owner_id) references finanza_core.workspaces(id,owner_id) on delete restrict
);
create table finanza_core.scheduled_payment_occurrences (
 payment_id uuid not null, workspace_id uuid not null, owner_id uuid not null,
 due_on date not null, completed boolean not null default false, updated_at timestamptz not null default now(),
 primary key(payment_id,due_on),
 foreign key(payment_id,workspace_id,owner_id) references finanza_core.scheduled_payments(id,workspace_id,owner_id) on delete restrict
);
alter table finanza_core.scheduled_payments enable row level security;
alter table finanza_core.scheduled_payment_occurrences enable row level security;
create policy scheduled_payments_read on finanza_core.scheduled_payments for select to authenticated using(owner_id=auth.uid());
create policy scheduled_occurrences_read on finanza_core.scheduled_payment_occurrences for select to authenticated using(owner_id=auth.uid());
revoke all on finanza_core.scheduled_payments,finanza_core.scheduled_payment_occurrences from public,anon,authenticated;
grant select on finanza_core.scheduled_payments,finanza_core.scheduled_payment_occurrences to authenticated;
create index scheduled_payments_workspace_idx on finanza_core.scheduled_payments(workspace_id,owner_id,archived);
create function finanza_core.create_scheduled_payment(p_id uuid,p_workspace uuid,p_title text,p_amount bigint,p_starts date,p_frequency text) returns uuid
language plpgsql security definer set search_path=pg_catalog,finanza_core,auth,pg_temp as $$
declare u uuid:=auth.uid(); old_row finanza_core.scheduled_payments%rowtype;
begin
 if u is null or not exists(select 1 from finanza_core.workspaces where id=p_workspace and owner_id=u) then raise exception 'No autorizado' using errcode='42501'; end if;
 if p_id is null or p_title is null or length(btrim(p_title)) not between 1 and 120 or p_amount is null or p_amount not between 1 and 9000000000000 or p_starts is null or p_frequency is null or p_frequency not in ('once','monthly') then raise exception 'Datos inválidos' using errcode='22023'; end if;
 insert into finanza_core.scheduled_payments(id,workspace_id,owner_id,title,amount_cop,starts_on,frequency) values(p_id,p_workspace,u,btrim(p_title),p_amount,p_starts,p_frequency) on conflict(id) do nothing;
 select * into old_row from finanza_core.scheduled_payments where id=p_id and workspace_id=p_workspace and owner_id=u;
 if not found or old_row.title<>btrim(p_title) or old_row.amount_cop<>p_amount or old_row.starts_on<>p_starts or old_row.frequency<>p_frequency then raise exception 'Identificador reutilizado' using errcode='22023'; end if;
 return p_id;
end $$;
create function finanza_core.set_scheduled_payment_completed(p_workspace uuid,p_id uuid,p_due date,p_completed boolean) returns void
language plpgsql security definer set search_path=pg_catalog,finanza_core,auth,pg_temp as $$
declare u uuid:=auth.uid(); item finanza_core.scheduled_payments%rowtype; expected date;
begin
 if u is null or p_due is null or p_completed is null then raise exception 'Datos inválidos' using errcode='22023'; end if;
 select * into item from finanza_core.scheduled_payments where id=p_id and workspace_id=p_workspace and owner_id=u and not archived for update;
 if not found then raise exception 'No autorizado' using errcode='42501'; end if;
 expected := (date_trunc('month',p_due)::date + (least(extract(day from item.starts_on)::int,extract(day from (date_trunc('month',p_due)+interval '1 month - 1 day'))::int)-1));
 if p_due<item.starts_on or (item.frequency='once' and p_due<>item.starts_on) or (item.frequency='monthly' and p_due<>expected) then raise exception 'Fecha de pago inválida' using errcode='22023'; end if;
 insert into finanza_core.scheduled_payment_occurrences(payment_id,workspace_id,owner_id,due_on,completed) values(p_id,p_workspace,u,p_due,p_completed)
 on conflict(payment_id,due_on) do update set completed=excluded.completed,updated_at=now() where scheduled_payment_occurrences.owner_id=u and scheduled_payment_occurrences.workspace_id=p_workspace;
 if not found then raise exception 'No autorizado' using errcode='42501'; end if;
end $$;
create function finanza_core.archive_scheduled_payment(p_workspace uuid,p_id uuid) returns void
language plpgsql security definer set search_path=pg_catalog,finanza_core,auth,pg_temp as $$
declare u uuid:=auth.uid();
begin
 if u is null then raise exception 'No autorizado' using errcode='42501'; end if;
 update finanza_core.scheduled_payments set archived=true where id=p_id and workspace_id=p_workspace and owner_id=u;
 if not found then raise exception 'No autorizado' using errcode='42501'; end if;
end $$;
revoke all on function finanza_core.create_scheduled_payment(uuid,uuid,text,bigint,date,text),finanza_core.set_scheduled_payment_completed(uuid,uuid,date,boolean),finanza_core.archive_scheduled_payment(uuid,uuid) from public,anon,authenticated;
grant execute on function finanza_core.create_scheduled_payment(uuid,uuid,text,bigint,date,text),finanza_core.set_scheduled_payment_completed(uuid,uuid,date,boolean),finanza_core.archive_scheduled_payment(uuid,uuid) to authenticated;
commit;
