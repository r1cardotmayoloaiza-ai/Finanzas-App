-- CANDIDATA: no aplicar hasta validar, revisar y confirmar en finanza-dev.
-- Depende de 001-003; no modifica el libro ni habilita escritura directa.
begin;
-- Este esquema debe permanecer fuera de los esquemas expuestos por la Data API.
create schema finanza_internal05;
revoke all on schema finanza_internal05 from public,anon,authenticated;
grant usage on schema finanza_internal05 to authenticated;
create table finanza_core.operation_details (
 operation_id uuid primary key, workspace_id uuid not null, owner_id uuid not null,
 category_id uuid, contact_id uuid, income_source text, notes text, receipt_reference text,
 check(income_source is null or length(btrim(income_source)) between 1 and 120),
 check(notes is null or length(notes)<=1000),
 check(receipt_reference is null or length(receipt_reference)<=200),
 foreign key(operation_id,workspace_id,owner_id) references finanza_core.operations(id,workspace_id,owner_id) on delete restrict,
 foreign key(category_id,workspace_id,owner_id) references finanza_core.categories(id,workspace_id,owner_id) on delete restrict,
 foreign key(contact_id,workspace_id,owner_id) references finanza_core.contacts(id,workspace_id,owner_id) on delete restrict
);
alter table finanza_core.operation_details enable row level security;
create policy operation_details_read on finanza_core.operation_details for select to authenticated using(owner_id=auth.uid());
revoke all on finanza_core.operation_details from public,anon,authenticated;
grant select on finanza_core.operation_details to authenticated;
create index operation_details_category_idx on finanza_core.operation_details(workspace_id,owner_id,category_id);
create index operation_details_contact_idx on finanza_core.operation_details(workspace_id,owner_id,contact_id);
create index operations_workspace_date_id_idx on finanza_core.operations(workspace_id,owner_id,occurred_on desc,id desc);
create index entries_workspace_operation_account_idx on finanza_core.entries(workspace_id,owner_id,operation_id,account_id);

-- SECURITY INVOKER: la lectura conserva los permisos y políticas RLS del usuario.
create function finanza_core.search_movements(
 p_workspace uuid,p_kind text default null,p_from date default null,p_to date default null,
 p_text text default null,p_account uuid default null,p_category uuid default null,p_contact uuid default null,
 p_status text default null,p_limit integer default 21,p_offset integer default 0
) returns setof finanza_core.operations language sql stable security invoker
set search_path=pg_catalog,finanza_core,pg_temp as $$
 select o.* from finanza_core.operations o
 where o.workspace_id=p_workspace
  and (p_kind is null or o.kind=p_kind)
  and (p_from is null or o.occurred_on>=p_from) and (p_to is null or o.occurred_on<=p_to)
  and (p_text is null or position(lower(p_text) in lower(o.description))>0)
  and (p_account is null or exists(select 1 from finanza_core.entries e where e.operation_id=o.id and e.workspace_id=o.workspace_id and e.owner_id=o.owner_id and e.account_id=p_account))
  and ((p_category is null and p_contact is null) or exists(select 1 from finanza_core.operation_details d where d.operation_id=coalesce(o.reverses_id,o.id) and d.workspace_id=o.workspace_id and d.owner_id=o.owner_id and (p_category is null or d.category_id=p_category) and (p_contact is null or d.contact_id=p_contact)))
  and (p_status is null or (p_status='reversal' and o.kind='reversal') or (p_status='reversed' and o.kind<>'reversal' and exists(select 1 from finanza_core.operations r where r.workspace_id=o.workspace_id and r.owner_id=o.owner_id and r.reverses_id=o.id)) or (p_status='active' and o.kind<>'reversal' and not exists(select 1 from finanza_core.operations r where r.workspace_id=o.workspace_id and r.owner_id=o.owner_id and r.reverses_id=o.id)))
 order by o.occurred_on desc,o.id desc limit least(greatest(coalesce(p_limit,21),1),101) offset greatest(coalesce(p_offset,0),0)
$$;
revoke all on function finanza_core.search_movements(uuid,text,date,date,text,uuid,uuid,uuid,text,integer,integer) from public,anon,authenticated;
grant execute on function finanza_core.search_movements(uuid,text,date,date,text,uuid,uuid,uuid,text,integer,integer) to authenticated;

-- SECURITY DEFINER: conserva la escritura del libro exclusivamente mediante post_operation.
-- El bloqueo por espacio es el mismo que utiliza post_operation y protege la idempotencia.
create function finanza_internal05.post_detailed_movement(
 p_workspace uuid,p_key uuid,p_kind text,p_account uuid,p_amount bigint,p_date date,p_description text,
 p_category uuid default null,p_contact uuid default null,p_source text default null,p_notes text default null,p_receipt text default null
) returns uuid language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); op uuid; existing finanza_core.operation_details%rowtype;
begin
 if u is null or p_key is null or p_kind is null or p_kind not in ('income','expense') then raise exception 'Datos inválidos o no autorizado' using errcode='22023'; end if;
 perform 1 from finanza_core.workspaces where id=p_workspace and owner_id=u for update;
 if not found then raise exception 'No autorizado' using errcode='42501'; end if;
 if p_category is not null and not exists(select 1 from finanza_core.categories where id=p_category and workspace_id=p_workspace and owner_id=u and kind=p_kind) then raise exception 'Categoría inválida' using errcode='22023'; end if;
 if p_contact is not null and not exists(select 1 from finanza_core.contacts where id=p_contact and workspace_id=p_workspace and owner_id=u and not archived) then raise exception 'Contacto inválido' using errcode='22023'; end if;
 if (p_source is not null and (p_kind<>'income' or length(btrim(p_source)) not between 1 and 120)) or length(p_notes)>1000 or length(p_receipt)>200 then raise exception 'Detalle inválido' using errcode='22023'; end if;
 select id into op from finanza_core.operations where workspace_id=p_workspace and owner_id=u and idempotency_key=p_key;
 if found then
  select * into existing from finanza_core.operation_details where operation_id=op and workspace_id=p_workspace and owner_id=u;
  if not found or existing.category_id is distinct from p_category or existing.contact_id is distinct from p_contact or existing.income_source is distinct from p_source or existing.notes is distinct from p_notes or existing.receipt_reference is distinct from p_receipt then raise exception 'Clave ya utilizada con otros detalles' using errcode='22023'; end if;
  return finanza_core.post_operation(p_workspace,p_key,p_kind,p_account,p_amount,p_date,p_description);
 end if;
 op:=finanza_core.post_operation(p_workspace,p_key,p_kind,p_account,p_amount,p_date,p_description);
 insert into finanza_core.operation_details(operation_id,workspace_id,owner_id,category_id,contact_id,income_source,notes,receipt_reference) values(op,p_workspace,u,p_category,p_contact,p_source,p_notes,p_receipt);
 return op;
end $$;
revoke all on function finanza_internal05.post_detailed_movement(uuid,uuid,text,uuid,bigint,date,text,uuid,uuid,text,text,text) from public,anon,authenticated;
grant execute on function finanza_internal05.post_detailed_movement(uuid,uuid,text,uuid,bigint,date,text,uuid,uuid,text,text,text) to authenticated;

-- Interfaz invocadora para PostgREST; las validaciones y la escritura viven en el esquema no expuesto.
create function finanza_core.post_detailed_movement(
 p_workspace uuid,p_key uuid,p_kind text,p_account uuid,p_amount bigint,p_date date,p_description text,
 p_category uuid default null,p_contact uuid default null,p_source text default null,p_notes text default null,p_receipt text default null
) returns uuid language sql security invoker set search_path='' as $$
 select finanza_internal05.post_detailed_movement(p_workspace,p_key,p_kind,p_account,p_amount,p_date,p_description,p_category,p_contact,p_source,p_notes,p_receipt)
$$;
revoke all on function finanza_core.post_detailed_movement(uuid,uuid,text,uuid,bigint,date,text,uuid,uuid,text,text,text) from public,anon,authenticated;
grant execute on function finanza_core.post_detailed_movement(uuid,uuid,text,uuid,bigint,date,text,uuid,uuid,text,text,text) to authenticated;
commit;
