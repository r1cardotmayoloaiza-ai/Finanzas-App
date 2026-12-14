-- Ordena por fecha del movimiento y, en empates, por la hora real de creación.
-- Requiere que search_movements exista (migraciones 009/039).
begin;

create or replace function finanza_core.search_movements(
 p_workspace uuid,p_kind text default null,p_from date default null,p_to date default null,
 p_text text default null,p_account uuid default null,p_category uuid default null,p_contact uuid default null,
 p_status text default null,p_limit integer default 21,p_offset integer default 0
) returns setof finanza_core.operations language sql stable security invoker
set search_path=pg_catalog,finanza_core,pg_temp as $$
 select o.* from finanza_core.operations o
 where o.workspace_id=p_workspace
  and exists(select 1 from finanza_core.entries visible_entry where visible_entry.operation_id=o.id and visible_entry.workspace_id=o.workspace_id and visible_entry.owner_id=o.owner_id and visible_entry.amount_cop<>0)
  and (p_kind is null or o.kind=p_kind)
  and (p_from is null or o.occurred_on>=p_from) and (p_to is null or o.occurred_on<=p_to)
  and (p_text is null or position(lower(p_text) in lower(o.description))>0)
  and (p_account is null or exists(select 1 from finanza_core.entries e where e.operation_id=o.id and e.workspace_id=o.workspace_id and e.owner_id=o.owner_id and e.account_id=p_account))
  and ((p_category is null and p_contact is null) or exists(select 1 from finanza_core.operation_details d where d.operation_id=coalesce(o.reverses_id,o.id) and d.workspace_id=o.workspace_id and d.owner_id=o.owner_id and (p_category is null or d.category_id=p_category) and (p_contact is null or d.contact_id=p_contact)))
  and (p_status is null or (p_status='reversal' and o.kind='reversal') or (p_status='reversed' and o.kind<>'reversal' and exists(select 1 from finanza_core.operations r where r.workspace_id=o.workspace_id and r.owner_id=o.owner_id and r.reverses_id=o.id)) or (p_status='active' and o.kind<>'reversal' and not exists(select 1 from finanza_core.operations r where r.workspace_id=o.workspace_id and r.owner_id=o.owner_id and r.reverses_id=o.id)))
 order by o.occurred_on desc,o.created_at desc,o.id desc
 limit least(greatest(coalesce(p_limit,21),1),101) offset greatest(coalesce(p_offset,0),0)
$$;

revoke all on function finanza_core.search_movements(uuid,text,date,date,text,uuid,uuid,uuid,text,integer,integer) from public,anon,authenticated;
grant execute on function finanza_core.search_movements(uuid,text,date,date,text,uuid,uuid,uuid,text,integer,integer) to authenticated;

commit;
