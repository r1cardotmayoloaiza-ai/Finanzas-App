begin;
create table finanza_core.contact_payment_details (
 id uuid primary key, workspace_id uuid not null, owner_id uuid not null,
 contact_id uuid not null, bank_name text not null check(length(btrim(bank_name)) between 1 and 120),
 destination_type text not null check(destination_type in ('savings','checking','key','wallet')),
 destination_value text not null check(length(btrim(destination_value)) between 1 and 160),
 archived boolean not null default false, created_at timestamptz not null default now(),
 foreign key(contact_id,workspace_id,owner_id) references finanza_core.contacts(id,workspace_id,owner_id),
 foreign key(workspace_id,owner_id) references finanza_core.workspaces(id,owner_id)
);
alter table finanza_core.contact_payment_details enable row level security;
create policy contact_payment_details_read on finanza_core.contact_payment_details for select to authenticated using(owner_id=auth.uid());
create policy contact_payment_details_edit on finanza_core.contact_payment_details for update to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid());
revoke all on finanza_core.contact_payment_details from public,anon,authenticated;
grant select on finanza_core.contact_payment_details to authenticated;
grant update(bank_name,destination_type,destination_value,archived) on finanza_core.contact_payment_details to authenticated;
create index contact_payment_details_owner_idx on finanza_core.contact_payment_details(workspace_id,owner_id) where not archived;
create function finanza_core.create_payment_contact(p_workspace uuid,p_id uuid,p_contact uuid,p_name text,p_bank text,p_type text,p_value text) returns uuid
language plpgsql security definer set search_path=pg_catalog,finanza_core,auth,pg_temp as $$
declare u uuid:=auth.uid(); c uuid; existing finanza_core.contact_payment_details%rowtype; existing_name text;
begin
 if u is null or p_id is null or p_bank is null or length(btrim(p_bank)) not between 1 and 120 or p_value is null or length(btrim(p_value)) not between 1 and 160 or p_type is null or p_type not in ('savings','checking','key','wallet') then raise exception 'Datos inválidos'; end if;
 perform 1 from finanza_core.workspaces where id=p_workspace and owner_id=u for update;
 if not found then raise exception 'No autorizado' using errcode='42501'; end if;
 select * into existing from finanza_core.contact_payment_details where id=p_id;
 if found then
  select name into existing_name from finanza_core.contacts where id=existing.contact_id and workspace_id=p_workspace and owner_id=u;
  if existing.workspace_id<>p_workspace or existing.owner_id<>u or (p_contact is not null and existing.contact_id<>p_contact) or (p_contact is null and existing_name is distinct from btrim(p_name)) or existing.bank_name<>btrim(p_bank) or existing.destination_type<>p_type or existing.destination_value<>btrim(p_value) then raise exception 'Identificador reutilizado'; end if;
  return p_id;
 end if;
 if p_contact is null then
  if p_name is null or length(btrim(p_name)) not between 1 and 120 then raise exception 'Nombre inválido'; end if;
  c:=finanza_core.create_contact(p_workspace,btrim(p_name));
 else
  c:=p_contact;
  if not exists(select 1 from finanza_core.contacts where id=c and workspace_id=p_workspace and owner_id=u and not archived) then raise exception 'Contacto inválido'; end if;
 end if;
 insert into finanza_core.contact_payment_details(id,workspace_id,owner_id,contact_id,bank_name,destination_type,destination_value) values(p_id,p_workspace,u,c,btrim(p_bank),p_type,btrim(p_value));
 return p_id;
end $$;
revoke all on function finanza_core.create_payment_contact(uuid,uuid,uuid,text,text,text,text) from public,anon,authenticated;
grant execute on function finanza_core.create_payment_contact(uuid,uuid,uuid,text,text,text,text) to authenticated;
commit;
