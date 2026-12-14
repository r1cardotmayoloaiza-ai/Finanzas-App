-- Instalar después de 009_detalle_movimientos_candidata.sql.
-- Guarda el total como un solo movimiento y sus productos en una tabla privada del mismo espacio.
begin;

create table if not exists finanza_core.operation_line_items (
 operation_id uuid not null,
 workspace_id uuid not null,
 owner_id uuid not null,
 position integer not null check(position between 1 and 30),
 description text not null check(length(btrim(description)) between 1 and 100),
 quantity integer not null default 1 check(quantity between 1 and 9999),
 amount_cop bigint not null check(amount_cop between 1 and 9000000000000),
 primary key(operation_id,position),
 foreign key(operation_id,workspace_id,owner_id)
   references finanza_core.operations(id,workspace_id,owner_id) on delete restrict
);

alter table finanza_core.operation_line_items enable row level security;
drop policy if exists operation_line_items_read on finanza_core.operation_line_items;
create policy operation_line_items_read on finanza_core.operation_line_items
 for select to authenticated using(owner_id=auth.uid());
revoke all on finanza_core.operation_line_items from public,anon,authenticated;
grant select on finanza_core.operation_line_items to authenticated;
create index if not exists operation_line_items_workspace_idx
 on finanza_core.operation_line_items(workspace_id,owner_id,operation_id,position);

create or replace function finanza_internal05.post_itemized_movement(
 p_workspace uuid,p_key uuid,p_kind text,p_account uuid,p_amount bigint,p_date date,p_description text,
 p_category uuid default null,p_contact uuid default null,p_source text default null,p_notes text default null,p_receipt text default null,
 p_items jsonb default '[]'::jsonb
) returns uuid language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); op uuid; input_items jsonb; stored_items jsonb; line_total numeric;
begin
 if u is null or p_items is null then
   raise exception 'Detalle de factura inválido' using errcode='22023';
 end if;
 if jsonb_typeof(p_items)<>'array' then
   raise exception 'Detalle de factura inválido' using errcode='22023';
 end if;
 if jsonb_array_length(p_items)<1 or jsonb_array_length(p_items)>30 then
   raise exception 'Detalle de factura inválido' using errcode='22023';
 end if;
 if exists(
   select 1 from jsonb_array_elements(p_items) item
   where jsonb_typeof(item)<>'object'
     or jsonb_typeof(item->'description')<>'string'
     or nullif(btrim(item->>'description'),'') is null
     or length(btrim(item->>'description'))>100
     or coalesce(item->>'quantity','') !~ '^[1-9][0-9]{0,3}$'
     or coalesce(item->>'amount','') !~ '^[1-9][0-9]{0,12}$'
     or case when coalesce(item->>'amount','') ~ '^[1-9][0-9]{0,12}$' then (item->>'amount')::numeric>9000000000000 else false end
 ) then raise exception 'Producto o valor inválido' using errcode='22023'; end if;
 select sum((item->>'amount')::numeric),
        jsonb_agg(jsonb_build_object('description',btrim(item->>'description'),'quantity',(item->>'quantity')::integer,'amount',(item->>'amount')::bigint) order by ord)
 into line_total,input_items
 from jsonb_array_elements(p_items) with ordinality as rows(item,ord);
 if p_amount is null or p_amount<1 or p_amount<>line_total then
   raise exception 'La suma de las líneas no coincide con el total del movimiento' using errcode='22023';
 end if;

 op:=finanza_internal05.post_detailed_movement(
   p_workspace,p_key,p_kind,p_account,p_amount,p_date,p_description,
   p_category,p_contact,p_source,p_notes,p_receipt
 );
 select jsonb_agg(jsonb_build_object('description',description,'quantity',quantity,'amount',amount_cop) order by position)
 into stored_items from finanza_core.operation_line_items where operation_id=op and workspace_id=p_workspace and owner_id=u;
 if stored_items is not null then
   if stored_items is distinct from input_items then
     raise exception 'Clave ya utilizada con otro desglose' using errcode='22023';
   end if;
   return op;
 end if;
 insert into finanza_core.operation_line_items(operation_id,workspace_id,owner_id,position,description,quantity,amount_cop)
 select op,p_workspace,u,(ord)::integer,btrim(item->>'description'),(item->>'quantity')::integer,(item->>'amount')::bigint
 from jsonb_array_elements(p_items) with ordinality as rows(item,ord);
 return op;
end $$;
revoke all on function finanza_internal05.post_itemized_movement(uuid,uuid,text,uuid,bigint,date,text,uuid,uuid,text,text,text,jsonb) from public,anon,authenticated;
grant execute on function finanza_internal05.post_itemized_movement(uuid,uuid,text,uuid,bigint,date,text,uuid,uuid,text,text,text,jsonb) to authenticated;

create or replace function finanza_core.post_itemized_movement(
 p_workspace uuid,p_key uuid,p_kind text,p_account uuid,p_amount bigint,p_date date,p_description text,
 p_category uuid default null,p_contact uuid default null,p_source text default null,p_notes text default null,p_receipt text default null,
 p_items jsonb default '[]'::jsonb
) returns uuid language sql security invoker set search_path='' as $$
 select finanza_internal05.post_itemized_movement(p_workspace,p_key,p_kind,p_account,p_amount,p_date,p_description,p_category,p_contact,p_source,p_notes,p_receipt,p_items)
$$;
revoke all on function finanza_core.post_itemized_movement(uuid,uuid,text,uuid,bigint,date,text,uuid,uuid,text,text,text,jsonb) from public,anon,authenticated;
grant execute on function finanza_core.post_itemized_movement(uuid,uuid,text,uuid,bigint,date,text,uuid,uuid,text,text,text,jsonb) to authenticated;
notify pgrst,'reload schema';
commit;
