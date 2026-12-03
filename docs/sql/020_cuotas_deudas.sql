-- Cuotas de obligaciones existentes. Instalar después de 010, 017 y 019.
begin;
create table finanza_core.debt_plans (
 id uuid primary key, workspace_id uuid not null, owner_id uuid not null,
 obligation_id uuid not null, payload jsonb not null,
 unique(id,workspace_id,owner_id), unique(obligation_id),
 foreign key(obligation_id,workspace_id,owner_id) references finanza_core.obligations(id,workspace_id,owner_id),
 foreign key(workspace_id,owner_id) references finanza_core.workspaces(id,owner_id)
);
create table finanza_core.debt_installments (
 payment_id uuid primary key, workspace_id uuid not null, owner_id uuid not null,
 plan_id uuid not null, obligation_id uuid not null, installment_no integer not null check(installment_no between 1 and 120),
 unique(plan_id,installment_no),
 foreign key(plan_id,workspace_id,owner_id) references finanza_core.debt_plans(id,workspace_id,owner_id),
 foreign key(payment_id,workspace_id,owner_id) references finanza_core.scheduled_payments(id,workspace_id,owner_id),
 foreign key(obligation_id,workspace_id,owner_id) references finanza_core.obligations(id,workspace_id,owner_id)
);
alter table finanza_core.debt_plans enable row level security;
alter table finanza_core.debt_installments enable row level security;
create policy debt_plans_read on finanza_core.debt_plans for select to authenticated using(owner_id=auth.uid());
create policy debt_installments_read on finanza_core.debt_installments for select to authenticated using(owner_id=auth.uid());
revoke all on finanza_core.debt_plans,finanza_core.debt_installments from public,anon,authenticated;
grant select on finanza_core.debt_plans,finanza_core.debt_installments to authenticated;

create function finanza_core.create_debt_plan(p_workspace uuid,p_key uuid,p_description text,p_contact uuid,p_creditor text,p_original bigint,p_pending bigint,p_date date,p_first_due date,p_count integer,p_amount bigint) returns uuid
language plpgsql security definer set search_path=pg_catalog,finanza_core,auth,pg_temp as $$
declare u uuid:=auth.uid(); ob uuid; old finanza_core.debt_plans%rowtype; payload jsonb; pay uuid; due date; i integer;
begin
 if u is null or p_key is null then raise exception 'No autorizado'; end if;
 perform 1 from finanza_core.workspaces where id=p_workspace and owner_id=u for update;
 if not found then raise exception 'No autorizado'; end if;
 if p_description is null or length(btrim(p_description)) not between 1 and 100 or p_count is null or p_count not between 1 and 120 or p_amount is null or p_amount not between 1 and 9000000000000 or p_first_due is null or p_date is null or p_first_due<p_date or (p_contact is null and (p_creditor is null or length(btrim(p_creditor)) not between 1 and 120)) then raise exception 'Datos de cuotas inválidos'; end if;
 payload:=jsonb_build_object('description',btrim(p_description),'contact',p_contact,'creditor',p_creditor,'original',p_original,'pending',p_pending,'date',p_date,'first',p_first_due,'count',p_count,'amount',p_amount);
 select * into old from finanza_core.debt_plans where id=p_key;
 if found then if old.workspace_id<>p_workspace or old.owner_id<>u or old.payload<>payload then raise exception 'Clave reutilizada'; end if; return old.obligation_id; end if;
 if p_contact is null then p_contact:=finanza_core.create_contact(p_workspace,btrim(p_creditor)); end if;
 ob:=finanza_core.create_existing_obligation(p_workspace,p_key,'payable',btrim(p_description),p_contact,p_original,p_pending,p_date,null);
 insert into finanza_core.debt_plans(id,workspace_id,owner_id,obligation_id,payload) values(p_key,p_workspace,u,ob,payload);
 for i in 1..p_count loop
  due:=(date_trunc('month',p_first_due)+(i-1)*interval '1 month')::date + (least(extract(day from p_first_due)::int,extract(day from (date_trunc('month',p_first_due)+i*interval '1 month'-interval '1 day'))::int)-1);
  pay:=gen_random_uuid();
  insert into finanza_core.scheduled_payments(id,workspace_id,owner_id,title,amount_cop,starts_on,frequency) values(pay,p_workspace,u,left(btrim(p_description),100)||' · cuota '||i||'/'||p_count,p_amount,due,'once');
  insert into finanza_core.debt_installments(payment_id,workspace_id,owner_id,plan_id,obligation_id,installment_no) values(pay,p_workspace,u,p_key,ob,i);
 end loop;
 return ob;
end $$;

-- Una cuota no puede marcarse pagada con el antiguo registro de gasto genérico.
create function finanza_core.guard_debt_installment() returns trigger language plpgsql security definer set search_path=pg_catalog,finanza_core,auth,pg_temp as $$
declare d finanza_core.debt_installments%rowtype;
begin
 select * into d from finanza_core.debt_installments where payment_id=new.payment_id and workspace_id=new.workspace_id and owner_id=new.owner_id;
 if found and new.completed and (new.operation_id is null or not exists(select 1 from finanza_core.operations o join finanza_core.obligation_entries e on e.operation_id=o.id and e.workspace_id=o.workspace_id and e.owner_id=o.owner_id where o.id=new.operation_id and o.kind='debt_payment' and o.workspace_id=d.workspace_id and o.owner_id=d.owner_id and e.obligation_id=d.obligation_id and e.principal_cop<0)) then raise exception 'La cuota requiere un abono vinculado'; end if;
 return new;
end $$;
create trigger guard_debt_installment before insert or update on finanza_core.scheduled_payment_occurrences for each row execute function finanza_core.guard_debt_installment();
create function finanza_core.guard_debt_archive() returns trigger language plpgsql security definer set search_path=pg_catalog,finanza_core,pg_temp as $$
begin if new.archived and not old.archived and exists(select 1 from finanza_core.debt_installments where payment_id=old.id) then raise exception 'No se puede archivar una cuota individual'; end if; return new; end $$;
create trigger guard_debt_archive before update on finanza_core.scheduled_payments for each row execute function finanza_core.guard_debt_archive();

create function finanza_core.pay_debt_installment(p_workspace uuid,p_id uuid,p_account uuid,p_paid_on date,p_interest bigint,p_key uuid) returns uuid
language plpgsql security definer set search_path=pg_catalog,finanza_core,auth,pg_temp as $$
declare u uuid:=auth.uid(); item finanza_core.scheduled_payments%rowtype; debt finanza_core.debt_installments%rowtype; occ finanza_core.scheduled_payment_occurrences%rowtype; result uuid;
begin
 if u is null or p_key is null or p_account is null or p_paid_on is null or p_interest is null then raise exception 'Datos inválidos'; end if;
 perform 1 from finanza_core.workspaces where id=p_workspace and owner_id=u for update;
 if not found then raise exception 'No autorizado'; end if;
 select * into debt from finanza_core.debt_installments where payment_id=p_id and workspace_id=p_workspace and owner_id=u;
 if not found then raise exception 'Cuota no encontrada'; end if;
 select * into item from finanza_core.scheduled_payments where id=p_id and workspace_id=p_workspace and owner_id=u and not archived for update;
 if not found or p_interest<0 or p_interest>=item.amount_cop then raise exception 'Intereses inválidos'; end if;
 select * into occ from finanza_core.scheduled_payment_occurrences where payment_id=p_id and due_on=item.starts_on and workspace_id=p_workspace and owner_id=u for update;
 if found and occ.completed then
  if not exists(select 1 from finanza_core.operations o join finanza_core.entries e on e.operation_id=o.id and e.workspace_id=o.workspace_id and e.owner_id=o.owner_id where o.id=occ.operation_id and o.workspace_id=p_workspace and o.owner_id=u and o.kind='debt_payment' and o.occurred_on=p_paid_on and e.account_id=p_account and (o.payload->>'interest')::bigint=p_interest) then raise exception 'La cuota ya fue pagada con otros datos'; end if;
  return occ.operation_id;
 end if;
 result:=finanza_core.post_operation(p_workspace,p_key,'debt_payment',p_account,item.amount_cop,p_paid_on,item.title,null,debt.obligation_id,p_interest,null);
 if exists(select 1 from finanza_core.operations where workspace_id=p_workspace and owner_id=u and reverses_id=result) then raise exception 'El pago fue revertido; usa una nueva clave'; end if;
 insert into finanza_core.scheduled_payment_occurrences(payment_id,workspace_id,owner_id,due_on,completed,operation_id) values(p_id,p_workspace,u,item.starts_on,true,result)
 on conflict(payment_id,due_on) do update set completed=true,operation_id=excluded.operation_id,updated_at=now() where scheduled_payment_occurrences.workspace_id=p_workspace and scheduled_payment_occurrences.owner_id=u;
 if not found then raise exception 'No autorizado'; end if;
 return result;
end $$;
revoke all on function finanza_core.create_debt_plan(uuid,uuid,text,uuid,text,bigint,bigint,date,date,integer,bigint),finanza_core.pay_debt_installment(uuid,uuid,uuid,date,bigint,uuid),finanza_core.guard_debt_installment(),finanza_core.guard_debt_archive() from public,anon,authenticated;
grant execute on function finanza_core.create_debt_plan(uuid,uuid,text,uuid,text,bigint,bigint,date,date,integer,bigint),finanza_core.pay_debt_installment(uuid,uuid,uuid,date,bigint,uuid) to authenticated;
commit;
