-- Frecuencias semanales y cada 15 días. Instalación transaccional.
begin;
alter table finanza_core.scheduled_payments drop constraint scheduled_payments_frequency_check;
alter table finanza_core.scheduled_payments add constraint scheduled_payments_frequency_check check (frequency in ('once','monthly','weekly','fortnightly'));
create or replace function finanza_core.create_scheduled_payment(p_id uuid,p_workspace uuid,p_title text,p_amount bigint,p_starts date,p_frequency text) returns uuid
language plpgsql security definer set search_path=pg_catalog,finanza_core,auth,pg_temp as $$
declare u uuid:=auth.uid(); old_row finanza_core.scheduled_payments%rowtype;
begin
 if u is null or not exists(select 1 from finanza_core.workspaces where id=p_workspace and owner_id=u) then raise exception 'No autorizado' using errcode='42501'; end if;
 if p_id is null or p_title is null or length(btrim(p_title)) not between 1 and 120 or p_amount is null or p_amount not between 1 and 9000000000000 or p_starts is null or p_frequency is null or p_frequency not in ('once','monthly','weekly','fortnightly') then raise exception 'Datos inválidos' using errcode='22023'; end if;
 insert into finanza_core.scheduled_payments(id,workspace_id,owner_id,title,amount_cop,starts_on,frequency) values(p_id,p_workspace,u,btrim(p_title),p_amount,p_starts,p_frequency) on conflict(id) do nothing;
 select * into old_row from finanza_core.scheduled_payments where id=p_id and workspace_id=p_workspace and owner_id=u;
 if not found or old_row.title<>btrim(p_title) or old_row.amount_cop<>p_amount or old_row.starts_on<>p_starts or old_row.frequency<>p_frequency then raise exception 'Identificador reutilizado' using errcode='22023'; end if;
 return p_id;
end $$;
create or replace function finanza_core.set_scheduled_payment_completed(p_workspace uuid,p_id uuid,p_due date,p_completed boolean) returns void
language plpgsql security definer set search_path=pg_catalog,finanza_core,auth,pg_temp as $$
declare u uuid:=auth.uid(); item finanza_core.scheduled_payments%rowtype; expected date;
begin
 if u is null or p_due is null or p_completed is null then raise exception 'Datos inválidos' using errcode='22023'; end if;
 select * into item from finanza_core.scheduled_payments where id=p_id and workspace_id=p_workspace and owner_id=u and not archived for update;
 if not found then raise exception 'No autorizado' using errcode='42501'; end if;
 expected := (date_trunc('month',p_due)::date + (least(extract(day from item.starts_on)::int,extract(day from (date_trunc('month',p_due)+interval '1 month - 1 day'))::int)-1));
 if p_due<item.starts_on or (item.frequency='once' and p_due<>item.starts_on) or (item.frequency='monthly' and p_due<>expected) or (item.frequency='weekly' and (p_due-item.starts_on)%7<>0) or (item.frequency='fortnightly' and (p_due-item.starts_on)%15<>0) then raise exception 'Fecha de pago inválida' using errcode='22023'; end if;
 insert into finanza_core.scheduled_payment_occurrences(payment_id,workspace_id,owner_id,due_on,completed) values(p_id,p_workspace,u,p_due,p_completed)
 on conflict(payment_id,due_on) do update set completed=excluded.completed,updated_at=now() where scheduled_payment_occurrences.owner_id=u and scheduled_payment_occurrences.workspace_id=p_workspace;
 if not found then raise exception 'No autorizado' using errcode='42501'; end if;
end $$;
create or replace function finanza_core.pay_scheduled_payment(p_workspace uuid,p_id uuid,p_due date,p_account uuid,p_paid_on date,p_key uuid) returns uuid
language plpgsql security definer set search_path=pg_catalog,finanza_core,auth,pg_temp as $$
declare u uuid:=auth.uid(); item finanza_core.scheduled_payments%rowtype; occurrence finanza_core.scheduled_payment_occurrences%rowtype; expected date; result uuid;
begin
 if u is null or p_due is null or p_paid_on is null or p_key is null or p_account is null then raise exception 'Datos inválidos' using errcode='22023'; end if;
 perform 1 from finanza_core.workspaces where id=p_workspace and owner_id=u for update;
 if not found then raise exception 'No autorizado' using errcode='42501'; end if;
 select * into item from finanza_core.scheduled_payments where id=p_id and workspace_id=p_workspace and owner_id=u and not archived for update;
 if not found then raise exception 'No autorizado' using errcode='42501'; end if;
 expected := date_trunc('month',p_due)::date + (least(extract(day from item.starts_on)::int,extract(day from (date_trunc('month',p_due)+interval '1 month - 1 day'))::int)-1);
 if p_due<item.starts_on or (item.frequency='once' and p_due<>item.starts_on) or (item.frequency='monthly' and p_due<>expected) or (item.frequency='weekly' and (p_due-item.starts_on)%7<>0) or (item.frequency='fortnightly' and (p_due-item.starts_on)%15<>0) then raise exception 'Fecha de vencimiento inválida' using errcode='22023'; end if;
 select * into occurrence from finanza_core.scheduled_payment_occurrences where payment_id=p_id and due_on=p_due and workspace_id=p_workspace and owner_id=u for update;
 if found and occurrence.completed then
  if occurrence.operation_id is null then raise exception 'Este recordatorio ya fue marcado sin gasto vinculado; revisa tus movimientos antes de volverlo a pendiente'; end if;
  if not exists(select 1 from finanza_core.operations o join finanza_core.entries e on e.operation_id=o.id and e.workspace_id=o.workspace_id and e.owner_id=o.owner_id where o.id=occurrence.operation_id and o.workspace_id=p_workspace and o.owner_id=u and o.occurred_on=p_paid_on and e.account_id=p_account) then
   raise exception 'Este pago ya fue registrado con otros datos; revisa tus movimientos';
  end if;
  return occurrence.operation_id;
 end if;
 result:=finanza_core.post_operation(p_workspace,p_key,'expense',p_account,item.amount_cop,p_paid_on,item.title);
 insert into finanza_core.scheduled_payment_occurrences(payment_id,workspace_id,owner_id,due_on,completed,operation_id)
 values(p_id,p_workspace,u,p_due,true,result)
 on conflict(payment_id,due_on) do update set completed=true,operation_id=excluded.operation_id,updated_at=now()
 where scheduled_payment_occurrences.owner_id=u and scheduled_payment_occurrences.workspace_id=p_workspace;
 if not found then raise exception 'No autorizado' using errcode='42501'; end if;
 return result;
end $$;
commit;
