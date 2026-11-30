-- Fase 06: candidato para desarrollo. No aplicar hasta revisión y pruebas independientes.
-- Requiere 001-003; no habilitar finanza_internal06 en Data API.
begin;
create schema finanza_internal06;
revoke all on schema finanza_internal06 from public, anon, authenticated;
grant usage on schema finanza_internal06 to authenticated;

-- Declaración histórica: no representa pagos anteriores ni genera caja.
create table finanza_core.obligation_openings (
 obligation_id uuid primary key, workspace_id uuid not null, owner_id uuid not null,
 operation_id uuid not null unique, original_cop bigint not null,
 initial_pending_cop bigint not null, notes text,
 check(original_cop between 1 and 9007199254740991),
 check(initial_pending_cop between 1 and original_cop),
 check(notes is null or length(notes)<=1000),
 foreign key(obligation_id,workspace_id,owner_id) references finanza_core.obligations(id,workspace_id,owner_id) on delete restrict,
 foreign key(operation_id,workspace_id,owner_id) references finanza_core.operations(id,workspace_id,owner_id) on delete restrict
);
alter table finanza_core.obligation_openings enable row level security;
create policy obligation_openings_read on finanza_core.obligation_openings for select to authenticated using(owner_id=auth.uid());
revoke all on finanza_core.obligation_openings from public,anon,authenticated;
grant select on finanza_core.obligation_openings to authenticated;

-- SECURITY DEFINER necesario para insertar el asiento sin conceder escritura directa.
-- Autentica, serializa por espacio y comprueba referencias y clave antes de escribir.
create function finanza_internal06.create_existing_obligation(
 p_workspace uuid,p_key uuid,p_kind text,p_description text,p_contact uuid,
 p_original bigint,p_pending bigint,p_date date,p_notes text default null
) returns uuid language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); ob uuid; op uuid; prior finanza_core.operations%rowtype; payload jsonb;
begin
 if u is null then raise exception 'No autorizado' using errcode='42501'; end if;
 perform 1 from finanza_core.workspaces where id=p_workspace and owner_id=u for update;
 if not found then raise exception 'No autorizado' using errcode='42501'; end if;
 if p_key is null or p_kind not in ('payable','receivable') or p_kind is null
 or p_description is null or length(btrim(p_description)) not between 1 and 500
 or p_original is null or p_pending is null or p_original not between 1 and 9007199254740991
 or p_pending not between 1 and p_original or p_date is null
 or p_date > (statement_timestamp() at time zone 'America/Bogota')::date
 or length(p_notes)>1000 then raise exception 'Datos inválidos'; end if;
 if p_contact is not null and not exists(select 1 from finanza_core.contacts where id=p_contact and workspace_id=p_workspace and owner_id=u and not archived) then raise exception 'Contacto inválido'; end if;
 payload:=jsonb_build_object('type','existing_obligation','kind',p_kind,'description',p_description,'contact',p_contact,'original',p_original,'pending',p_pending,'date',p_date,'notes',p_notes);
 select * into prior from finanza_core.operations where workspace_id=p_workspace and owner_id=u and idempotency_key=p_key;
 if found then
  if prior.payload<>payload then raise exception 'Clave de idempotencia utilizada con otros datos'; end if;
  select obligation_id into ob from finanza_core.obligation_openings where operation_id=prior.id and workspace_id=p_workspace and owner_id=u;
  if ob is null then raise exception 'Operación inconsistente'; end if;
  return ob;
 end if;
 insert into finanza_core.obligations(workspace_id,owner_id,contact_id,kind,description) values(p_workspace,u,p_contact,p_kind,p_description) returning id into ob;
 insert into finanza_core.operations(workspace_id,owner_id,idempotency_key,payload,kind,description,occurred_on) values(p_workspace,u,p_key,payload,'opening',p_description,p_date) returning id into op;
 insert into finanza_core.obligation_entries(operation_id,obligation_id,workspace_id,owner_id,principal_cop) values(op,ob,p_workspace,u,p_pending);
 insert into finanza_core.obligation_openings(obligation_id,workspace_id,owner_id,operation_id,original_cop,initial_pending_cop,notes) values(ob,p_workspace,u,op,p_original,p_pending,p_notes);
 return ob;
end $$;
revoke all on function finanza_internal06.create_existing_obligation(uuid,uuid,text,text,uuid,bigint,bigint,date,text) from public,anon,authenticated;
grant execute on function finanza_internal06.create_existing_obligation(uuid,uuid,text,text,uuid,bigint,bigint,date,text) to authenticated;
create function finanza_core.create_existing_obligation(
 p_workspace uuid,p_key uuid,p_kind text,p_description text,p_contact uuid,
 p_original bigint,p_pending bigint,p_date date,p_notes text default null
) returns uuid language sql security invoker set search_path='' as $$
 select finanza_internal06.create_existing_obligation(p_workspace,p_key,p_kind,p_description,p_contact,p_original,p_pending,p_date,p_notes)
$$;
revoke all on function finanza_core.create_existing_obligation(uuid,uuid,text,text,uuid,bigint,bigint,date,text) from public,anon,authenticated;
grant execute on function finanza_core.create_existing_obligation(uuid,uuid,text,text,uuid,bigint,bigint,date,text) to authenticated;
commit;
