-- Reconciliar el avance informado sin crear movimientos ni cambiar el saldo.
begin;
alter table finanza_core.debt_installments
  add column if not exists reported_paid boolean not null default false;

create or replace function finanza_core.guard_debt_archive() returns trigger
language plpgsql security definer set search_path=pg_catalog,finanza_core,pg_temp as $$
begin
 if new.archived and not old.archived and exists(
  select 1 from finanza_core.debt_installments d join finanza_core.obligations o
    on o.id=d.obligation_id and o.workspace_id=d.workspace_id and o.owner_id=d.owner_id
  where d.payment_id=old.id and d.workspace_id=old.workspace_id and d.owner_id=old.owner_id
    and not o.archived and not d.reported_paid
 ) then raise exception 'No se puede archivar una cuota individual'; end if;
 return new;
end $$;

create or replace function finanza_core.set_debt_last_paid(
 p_workspace uuid, p_obligation uuid, p_last_paid integer
) returns void language plpgsql security definer
set search_path=pg_catalog,finanza_core,auth,pg_temp as $$
declare u uuid:=auth.uid(); plan uuid; off_no integer; total integer; item record; mark_paid boolean;
begin
 if u is null then raise exception 'No autorizado' using errcode='42501'; end if;
 perform 1 from finanza_core.workspaces where id=p_workspace and owner_id=u for update;
 if not found then raise exception 'No autorizado' using errcode='42501'; end if;
 perform 1 from finanza_core.obligations where id=p_obligation and workspace_id=p_workspace
  and owner_id=u and kind='payable' and not archived for update;
 if not found then raise exception 'Deuda no disponible'; end if;
 select id,installment_offset into plan,off_no from finanza_core.debt_plans
  where obligation_id=p_obligation and workspace_id=p_workspace and owner_id=u for update;
 if not found then raise exception 'Plan no encontrado'; end if;
 select count(*) into total from finanza_core.debt_installments
  where plan_id=plan and workspace_id=p_workspace and owner_id=u;
 if p_last_paid is null or p_last_paid<off_no or p_last_paid>off_no+total then
  raise exception 'La ultima cuota pagada debe estar entre % y %',off_no,off_no+total using errcode='22023';
 end if;
 -- Nunca deshacer ni duplicar un pago contable ya registrado.
 if exists(select 1 from finanza_core.debt_installments d
   join finanza_core.scheduled_payment_occurrences o on o.payment_id=d.payment_id
    and o.workspace_id=d.workspace_id and o.owner_id=d.owner_id and o.completed
   where d.plan_id=plan and d.workspace_id=p_workspace and d.owner_id=u
    and d.installment_no+off_no>p_last_paid) then
  raise exception 'Hay pagos registrados posteriores. Reviertelos desde Movimientos si corresponde.' using errcode='22023';
 end if;
 for item in select d.payment_id,d.installment_no,d.reported_paid,
   exists(select 1 from finanza_core.scheduled_payment_occurrences o
     where o.payment_id=d.payment_id and o.workspace_id=d.workspace_id and o.owner_id=d.owner_id and o.completed) as recorded
   from finanza_core.debt_installments d
   where d.plan_id=plan and d.workspace_id=p_workspace and d.owner_id=u
 loop
  if item.recorded then continue; end if;
  mark_paid:=item.installment_no+off_no<=p_last_paid;
  if mark_paid and not item.reported_paid then
   update finanza_core.debt_installments set reported_paid=true
    where payment_id=item.payment_id and workspace_id=p_workspace and owner_id=u;
   update finanza_core.scheduled_payments set archived=true
    where id=item.payment_id and workspace_id=p_workspace and owner_id=u;
  elsif not mark_paid and item.reported_paid then
   update finanza_core.scheduled_payments set archived=false
    where id=item.payment_id and workspace_id=p_workspace and owner_id=u;
   update finanza_core.debt_installments set reported_paid=false
    where payment_id=item.payment_id and workspace_id=p_workspace and owner_id=u;
  end if;
 end loop;
end $$;
revoke all on function finanza_core.set_debt_last_paid(uuid,uuid,integer) from public,anon,authenticated;
grant execute on function finanza_core.set_debt_last_paid(uuid,uuid,integer) to authenticated;
-- La funcion anterior cambiaba el total del plan.
revoke execute on function finanza_core.update_debt_installment_number(uuid,uuid,integer) from authenticated;
commit;
notify pgrst, 'reload schema';
