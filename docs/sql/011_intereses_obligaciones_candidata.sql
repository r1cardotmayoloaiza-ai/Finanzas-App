-- Candidata para finanza-dev: intereses sin amortización de capital. Requiere 001-003.
-- No exponer finanza_internal06. No aplicar antes de revisión y pruebas Cloud.
begin;
create table finanza_core.obligation_interest (
 operation_id uuid primary key, workspace_id uuid not null, owner_id uuid not null,
 obligation_id uuid not null, direction text not null check(direction in ('paid','received')),
 amount_cop bigint not null check(amount_cop between 1 and 9007199254740991),
 foreign key(operation_id,workspace_id,owner_id) references finanza_core.operations(id,workspace_id,owner_id) on delete restrict,
 foreign key(obligation_id,workspace_id,owner_id) references finanza_core.obligations(id,workspace_id,owner_id) on delete restrict
);
alter table finanza_core.obligation_interest enable row level security;
create policy obligation_interest_read on finanza_core.obligation_interest for select to authenticated using(owner_id=auth.uid());
revoke all on finanza_core.obligation_interest from public,anon,authenticated;
grant select on finanza_core.obligation_interest to authenticated;
create index obligation_interest_obligation_idx on finanza_core.obligation_interest(workspace_id,owner_id,obligation_id);

-- La función del libro original desconoce esta tabla. Estos controles se ejecutan
-- también al usar el RPC anterior y evitan alterar retroactivamente la historia.
create function finanza_internal06.guard_interest_history() returns trigger
language plpgsql security definer set search_path='' as $$
declare v_date date; v_kind text;
begin
 if tg_table_name='obligation_entries' then
  select occurred_on,kind into v_date,v_kind
    from finanza_core.operations where id=new.operation_id and workspace_id=new.workspace_id and owner_id=new.owner_id;
  if exists(select 1 from finanza_core.obligation_interest i
      join finanza_core.operations io on io.id=i.operation_id and io.workspace_id=i.workspace_id and io.owner_id=i.owner_id
      where i.obligation_id=new.obligation_id and i.workspace_id=new.workspace_id and i.owner_id=new.owner_id and io.occurred_on>v_date) then
   raise exception 'La fecha precede a intereses registrados para la obligación';
  end if;
  if v_kind='reversal' and new.principal_cop<0 and
     coalesce((select sum(e.principal_cop) from finanza_core.obligation_entries e where e.obligation_id=new.obligation_id and e.workspace_id=new.workspace_id and e.owner_id=new.owner_id),0)+new.principal_cop=0 and
     exists(select 1 from finanza_core.obligation_interest i where i.obligation_id=new.obligation_id and i.workspace_id=new.workspace_id and i.owner_id=new.owner_id and not exists
       (select 1 from finanza_core.operations r where r.reverses_id=i.operation_id and r.workspace_id=i.workspace_id and r.owner_id=i.owner_id and r.occurred_on<=v_date)) then
   raise exception 'Revierte primero los intereses asociados a la obligación';
  end if;
 else
  if new.kind='reversal' and exists(select 1 from finanza_core.obligation_interest i
      join finanza_core.obligation_entries e on e.obligation_id=i.obligation_id and e.workspace_id=i.workspace_id and e.owner_id=i.owner_id
      join finanza_core.operations o on o.id=e.operation_id and o.workspace_id=e.workspace_id and o.owner_id=e.owner_id
      where i.operation_id=new.reverses_id and i.workspace_id=new.workspace_id and i.owner_id=new.owner_id and o.occurred_on>new.occurred_on) then
   raise exception 'La reversión precede a movimientos posteriores de la obligación';
  end if;
  if new.kind='reversal' and exists(select 1 from finanza_core.obligation_interest i
      join finanza_core.obligation_interest later on later.obligation_id=i.obligation_id and later.workspace_id=i.workspace_id and later.owner_id=i.owner_id
      join finanza_core.operations o on o.id=later.operation_id and o.workspace_id=later.workspace_id and o.owner_id=later.owner_id
      where i.operation_id=new.reverses_id and i.workspace_id=new.workspace_id and i.owner_id=new.owner_id and o.occurred_on>new.occurred_on) then
   raise exception 'La reversión precede a intereses posteriores de la obligación';
  end if;
 end if;
 return new;
end $$;
revoke all on function finanza_internal06.guard_interest_history() from public,anon,authenticated;
create trigger obligation_entry_interest_history before insert on finanza_core.obligation_entries for each row execute function finanza_internal06.guard_interest_history();
create trigger interest_reversal_history before insert on finanza_core.operations for each row execute function finanza_internal06.guard_interest_history();

-- SECURITY DEFINER es necesario para registrar la relación de interés sin permitir escritura directa.
-- La operación de caja se realiza mediante la función financiera existente y se revierte con ella.
create function finanza_internal06.post_obligation_interest(p_workspace uuid,p_key uuid,p_obligation uuid,p_account uuid,p_amount bigint,p_date date,p_description text)
returns uuid language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); k text; op uuid; old finanza_core.obligation_interest%rowtype; existing uuid; bal numeric;
begin
 if u is null then raise exception 'No autorizado' using errcode='42501'; end if;
 perform 1 from finanza_core.workspaces where id=p_workspace and owner_id=u for update;
 if not found then raise exception 'No autorizado' using errcode='42501'; end if;
 if p_key is null or p_amount is null or p_amount not between 1 and 9007199254740991 or p_date is null or p_description is null or length(btrim(p_description)) not between 1 and 500 then raise exception 'Datos inválidos'; end if;
 select kind into k from finanza_core.obligations where id=p_obligation and workspace_id=p_workspace and owner_id=u;
 if not found then raise exception 'Obligación inválida'; end if;
 select id into existing from finanza_core.operations where workspace_id=p_workspace and owner_id=u and idempotency_key=p_key;
 if existing is not null then
  select * into old from finanza_core.obligation_interest where operation_id=existing and workspace_id=p_workspace and owner_id=u;
  if not found or old.obligation_id<>p_obligation or old.amount_cop<>p_amount or old.direction<>(case when k='payable' then 'paid' else 'received' end) then raise exception 'Clave utilizada con otros datos'; end if;
  -- post_operation comprueba cuenta, fecha y descripción originales antes de devolver el id.
  return finanza_core.post_operation(p_workspace,p_key,case when k='payable' then 'expense' else 'income' end,p_account,p_amount,p_date,p_description,null,null,0,null);
 end if;
 select coalesce(sum(principal_cop),0) into bal from finanza_core.obligation_entries where obligation_id=p_obligation and workspace_id=p_workspace and owner_id=u;
 if bal<=0 then raise exception 'La obligación no tiene capital pendiente'; end if;
 if exists(select 1 from finanza_core.obligation_entries e join finanza_core.operations o on o.id=e.operation_id and o.workspace_id=e.workspace_id and o.owner_id=e.owner_id where e.obligation_id=p_obligation and e.workspace_id=p_workspace and e.owner_id=u and o.occurred_on>p_date) then raise exception 'La fecha precede a movimientos de la obligación'; end if;
 op:=finanza_core.post_operation(p_workspace,p_key,case when k='payable' then 'expense' else 'income' end,p_account,p_amount,p_date,p_description,null,null,0,null);
 insert into finanza_core.obligation_interest(operation_id,workspace_id,owner_id,obligation_id,direction,amount_cop) values(op,p_workspace,u,p_obligation,case when k='payable' then 'paid' else 'received' end,p_amount);
 return op;
end $$;
revoke all on function finanza_internal06.post_obligation_interest(uuid,uuid,uuid,uuid,bigint,date,text) from public,anon,authenticated;
grant execute on function finanza_internal06.post_obligation_interest(uuid,uuid,uuid,uuid,bigint,date,text) to authenticated;
create function finanza_core.post_obligation_interest(p_workspace uuid,p_key uuid,p_obligation uuid,p_account uuid,p_amount bigint,p_date date,p_description text)
returns uuid language sql security invoker set search_path='' as $$
 select finanza_internal06.post_obligation_interest(p_workspace,p_key,p_obligation,p_account,p_amount,p_date,p_description)
$$;
revoke all on function finanza_core.post_obligation_interest(uuid,uuid,uuid,uuid,bigint,date,text) from public,anon,authenticated;
grant execute on function finanza_core.post_obligation_interest(uuid,uuid,uuid,uuid,bigint,date,text) to authenticated;
commit;
