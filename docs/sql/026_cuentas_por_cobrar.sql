begin;
create table finanza_core.receivable_contacts (
 obligation_id uuid primary key, workspace_id uuid not null, owner_id uuid not null, request_id uuid not null unique,
 person_name text not null check(length(btrim(person_name)) between 1 and 120), phone text check(phone is null or length(phone)<=40),
 initial_amount bigint not null check(initial_amount between 1 and 9000000000000), created_at timestamptz not null default now(),
 foreign key(obligation_id,workspace_id,owner_id) references finanza_core.obligations(id,workspace_id,owner_id)
);
alter table finanza_core.receivable_contacts enable row level security;
create policy receivable_contacts_read on finanza_core.receivable_contacts for select to authenticated using(owner_id=auth.uid());
revoke all on finanza_core.receivable_contacts from public,anon,authenticated;
grant select on finanza_core.receivable_contacts to authenticated;
create function finanza_core.create_receivable_contact(p_workspace uuid,p_key uuid,p_name text,p_phone text,p_amount bigint) returns uuid
language plpgsql security definer set search_path=pg_catalog,finanza_core,auth,pg_temp as $$
declare u uuid:=auth.uid(); old finanza_core.receivable_contacts%rowtype; contact uuid; obligation uuid; clean_phone text:=nullif(btrim(p_phone),'');
begin
 if u is null or p_key is null or p_name is null or length(btrim(p_name)) not between 1 and 120 or length(clean_phone)>40 or p_amount is null or p_amount not between 1 and 9000000000000 then raise exception 'Datos inválidos' using errcode='22023'; end if;
 perform 1 from finanza_core.workspaces where id=p_workspace and owner_id=u for update;
 if not found then raise exception 'No autorizado' using errcode='42501'; end if;
 select * into old from finanza_core.receivable_contacts where request_id=p_key;
 if found then
  if old.workspace_id<>p_workspace or old.owner_id<>u or old.person_name<>btrim(p_name) or old.phone is distinct from clean_phone or old.initial_amount<>p_amount then raise exception 'Identificador reutilizado'; end if;
  return old.obligation_id;
 end if;
 contact:=finanza_core.create_contact(p_workspace,btrim(p_name));
 obligation:=finanza_core.create_existing_obligation(p_workspace,p_key,'receivable',btrim(p_name),contact,p_amount,p_amount,(statement_timestamp() at time zone 'America/Bogota')::date,null);
 insert into finanza_core.receivable_contacts(obligation_id,workspace_id,owner_id,request_id,person_name,phone,initial_amount) values(obligation,p_workspace,u,p_key,btrim(p_name),clean_phone,p_amount);
 return obligation;
end $$;
revoke all on function finanza_core.create_receivable_contact(uuid,uuid,text,text,bigint) from public,anon;
grant execute on function finanza_core.create_receivable_contact(uuid,uuid,text,text,bigint) to authenticated;
commit;
