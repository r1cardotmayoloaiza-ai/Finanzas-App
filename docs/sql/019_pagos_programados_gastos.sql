-- Pago del calendario y gasto en el libro, dentro de una sola transacción.
begin;
alter table finanza_core.scheduled_payment_occurrences add column operation_id uuid;
alter table finanza_core.scheduled_payment_occurrences add constraint scheduled_occurrence_operation_fk
 foreign key(operation_id,workspace_id,owner_id) references finanza_core.operations(id,workspace_id,owner_id) on delete restrict;
create unique index scheduled_occurrence_operation_unique on finanza_core.scheduled_payment_occurrences(operation_id) where operation_id is not null;

create function finanza_core.pay_scheduled_payment(p_workspace uuid,p_id uuid,p_due date,p_account uuid,p_paid_on date,p_key uuid) returns uuid
language plpgsql security definer set search_path=pg_catalog,finanza_core,auth,pg_temp as $$
declare u uuid:=auth.uid(); item finanza_core.scheduled_payments%rowtype; occurrence finanza_core.scheduled_payment_occurrences%rowtype; expected date; result uuid;
begin
 if u is null or p_due is null or p_paid_on is null or p_key is null or p_account is null then raise exception 'Datos inválidos' using errcode='22023'; end if;
 perform 1 from finanza_core.workspaces where id=p_workspace and owner_id=u for update;
 if not found then raise exception 'No autorizado' using errcode='42501'; end if;
 select * into item from finanza_core.scheduled_payments where id=p_id and workspace_id=p_workspace and owner_id=u and not archived for update;
 if not found then raise exception 'No autorizado' using errcode='42501'; end if;
 expected := date_trunc('month',p_due)::date + (least(extract(day from item.starts_on)::int,extract(day from (date_trunc('month',p_due)+interval '1 month - 1 day'))::int)-1);
 if p_due<item.starts_on or (item.frequency='once' and p_due<>item.starts_on) or (item.frequency='monthly' and p_due<>expected) then raise exception 'Fecha de vencimiento inválida' using errcode='22023'; end if;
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

-- Una reversión desde Movimientos también vuelve pendiente el vencimiento vinculado.
create function finanza_core.sync_scheduled_payment_reversal() returns trigger
language plpgsql security definer set search_path=pg_catalog,finanza_core,pg_temp as $$
begin
 if new.kind='reversal' then
  update finanza_core.scheduled_payment_occurrences set completed=false,updated_at=now()
  where operation_id=new.reverses_id and workspace_id=new.workspace_id and owner_id=new.owner_id and completed;
 end if;
 return new;
end $$;
create trigger sync_scheduled_payment_reversal after insert on finanza_core.operations for each row execute function finanza_core.sync_scheduled_payment_reversal();

-- El antiguo botón no puede cambiar la marca de un gasto sin revertirlo.
create function finanza_core.guard_scheduled_payment_link() returns trigger
language plpgsql security definer set search_path=pg_catalog,finanza_core,pg_temp as $$
begin
 if old.operation_id is not null and new.operation_id=old.operation_id and new.completed is distinct from old.completed
    and not (not new.completed and exists(select 1 from finanza_core.operations where reverses_id=old.operation_id and workspace_id=old.workspace_id and owner_id=old.owner_id))
 then raise exception 'Para deshacer este pago, revierte el movimiento vinculado'; end if;
 return new;
end $$;
create trigger guard_scheduled_payment_link before update on finanza_core.scheduled_payment_occurrences for each row execute function finanza_core.guard_scheduled_payment_link();
revoke all on function finanza_core.pay_scheduled_payment(uuid,uuid,date,uuid,date,uuid),finanza_core.sync_scheduled_payment_reversal(),finanza_core.guard_scheduled_payment_link() from public,anon,authenticated;
grant execute on function finanza_core.pay_scheduled_payment(uuid,uuid,date,uuid,date,uuid) to authenticated;
commit;
