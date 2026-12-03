-- Cambiar nombre y acreedor sin modificar saldos ni movimientos existentes.
begin;
create function finanza_core.update_debt_identity(p_workspace uuid,p_obligation uuid,p_description text,p_creditor text,p_amount bigint,p_first_due date) returns void
language plpgsql security definer set search_path=pg_catalog,finanza_core,auth,pg_temp as $$
declare u uuid:=auth.uid(); debt finanza_core.obligations%rowtype; current_name text; new_contact uuid; item record; n integer:=0; due date; pending_count integer;
begin
 if u is null then raise exception 'No autorizado' using errcode='42501'; end if;
 perform 1 from finanza_core.workspaces where id=p_workspace and owner_id=u for update;
 if not found then raise exception 'No autorizado' using errcode='42501'; end if;
 if p_description is null or length(btrim(p_description)) not between 1 and 100 or p_creditor is null or length(btrim(p_creditor)) not between 1 and 120 then raise exception 'Datos inválidos' using errcode='22023'; end if;
 select * into debt from finanza_core.obligations where id=p_obligation and workspace_id=p_workspace and owner_id=u and kind='payable' for update;
 if not found then raise exception 'Deuda no encontrada' using errcode='42501'; end if;
 select name into current_name from finanza_core.contacts where id=debt.contact_id and workspace_id=p_workspace and owner_id=u and not archived;
 if current_name is distinct from btrim(p_creditor) then new_contact:=finanza_core.create_contact(p_workspace,btrim(p_creditor)); else new_contact:=debt.contact_id; end if;
 update finanza_core.obligations set description=btrim(p_description),contact_id=new_contact where id=p_obligation and workspace_id=p_workspace and owner_id=u;
 -- Solo cambia las cuotas todavía pendientes; conserva los movimientos históricos.
 select count(*) into pending_count from finanza_core.debt_installments di join finanza_core.scheduled_payments p on p.id=di.payment_id and p.workspace_id=di.workspace_id and p.owner_id=di.owner_id
 where di.obligation_id=p_obligation and di.workspace_id=p_workspace and di.owner_id=u and not p.archived and not exists(select 1 from finanza_core.scheduled_payment_occurrences oc where oc.payment_id=p.id and oc.workspace_id=p_workspace and oc.owner_id=u and oc.completed);
 if pending_count>0 and (p_amount is null or p_amount not between 1 and 9000000000000 or p_first_due is null) then raise exception 'Revisa el valor y la fecha de la próxima cuota' using errcode='22023'; end if;
 for item in select p.id,di.installment_no,di.plan_id from finanza_core.debt_installments di join finanza_core.scheduled_payments p on p.id=di.payment_id and p.workspace_id=di.workspace_id and p.owner_id=di.owner_id where di.obligation_id=p_obligation and di.workspace_id=p_workspace and di.owner_id=u and not p.archived and not exists(select 1 from finanza_core.scheduled_payment_occurrences oc where oc.payment_id=p.id and oc.workspace_id=p_workspace and oc.owner_id=u and oc.completed) order by di.installment_no loop
  due:=(date_trunc('month',p_first_due)+n*interval '1 month')::date+(least(extract(day from p_first_due)::int,extract(day from (date_trunc('month',p_first_due)+(n+1)*interval '1 month'-interval '1 day'))::int)-1);
  update finanza_core.scheduled_payments set title=left(btrim(p_description),100)||' · cuota '||item.installment_no||'/'||coalesce((select (dp.payload->>'count')::int from finanza_core.debt_plans dp where dp.id=item.plan_id and dp.workspace_id=p_workspace and dp.owner_id=u),item.installment_no),amount_cop=p_amount,starts_on=due where id=item.id and workspace_id=p_workspace and owner_id=u;
  n:=n+1;
 end loop;
end $$;
revoke all on function finanza_core.update_debt_identity(uuid,uuid,text,text,bigint,date) from public,anon,authenticated;
grant execute on function finanza_core.update_debt_identity(uuid,uuid,text,text,bigint,date) to authenticated;
commit;
