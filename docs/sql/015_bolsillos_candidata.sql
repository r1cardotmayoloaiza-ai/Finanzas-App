-- Candidata para ensayo aislado. No instalar sin revisar respaldo y pruebas de concurrencia.
begin;
create table finanza_core.pockets (
 id uuid primary key, workspace_id uuid not null, owner_id uuid not null, account_id uuid not null,
 name text not null check(length(btrim(name)) between 1 and 120),
 reserved_cop bigint not null default 0 check(reserved_cop between 0 and 9000000000000),
 archived boolean not null default false, created_at timestamptz not null default now(),
 foreign key(workspace_id,owner_id) references finanza_core.workspaces(id,owner_id) on delete restrict,
 foreign key(account_id,workspace_id,owner_id) references finanza_core.accounts(id,workspace_id,owner_id) on delete restrict,
 unique(id,workspace_id,owner_id)
);
create table finanza_core.pocket_events (
 id uuid primary key, workspace_id uuid not null, owner_id uuid not null, pocket_id uuid not null,
 target_cop bigint not null check(target_cop between 0 and 9000000000000), delta_cop bigint not null,
 created_at timestamptz not null default now(),
 foreign key(pocket_id,workspace_id,owner_id) references finanza_core.pockets(id,workspace_id,owner_id) on delete restrict
);
alter table finanza_core.pockets enable row level security;
alter table finanza_core.pocket_events enable row level security;
create policy pockets_read on finanza_core.pockets for select to authenticated using(owner_id=auth.uid());
create policy pocket_events_read on finanza_core.pocket_events for select to authenticated using(owner_id=auth.uid());
revoke all on finanza_core.pockets,finanza_core.pocket_events from public,anon,authenticated;
grant select on finanza_core.pockets,finanza_core.pocket_events to authenticated;
create index pockets_account_idx on finanza_core.pockets(workspace_id,owner_id,account_id);

create function finanza_core.create_pocket(p_id uuid,p_workspace uuid,p_account uuid,p_name text) returns uuid
language plpgsql security definer set search_path=pg_catalog,finanza_core,auth,pg_temp as $$
declare u uuid:=auth.uid(); previous finanza_core.pockets%rowtype;
begin
 if u is null or p_id is null or p_name is null or length(btrim(p_name)) not between 1 and 120 then raise exception 'Datos inválidos' using errcode='22023'; end if;
 perform 1 from finanza_core.workspaces where id=p_workspace and owner_id=u for update;
 if not found or not exists(select 1 from finanza_core.accounts where id=p_account and workspace_id=p_workspace and owner_id=u and kind<>'credit_card' and not archived) then raise exception 'No autorizado o cuenta inválida' using errcode='42501'; end if;
 insert into finanza_core.pockets(id,workspace_id,owner_id,account_id,name) values(p_id,p_workspace,u,p_account,btrim(p_name)) on conflict(id) do nothing;
 select * into previous from finanza_core.pockets where id=p_id and workspace_id=p_workspace and owner_id=u;
 if not found or previous.account_id<>p_account or previous.name<>btrim(p_name) then raise exception 'Identificador reutilizado' using errcode='22023'; end if;
 return p_id;
end $$;

create function finanza_core.set_pocket_reservation(p_workspace uuid,p_id uuid,p_target bigint,p_key uuid) returns uuid
language plpgsql security definer set search_path=pg_catalog,finanza_core,auth,pg_temp as $$
declare u uuid:=auth.uid(); pocket finanza_core.pockets%rowtype; prior finanza_core.pocket_events%rowtype; balance numeric; reserved numeric;
begin
 if u is null or p_key is null or p_target is null or p_target not between 0 and 9000000000000 then raise exception 'Datos inválidos' using errcode='22023'; end if;
 perform 1 from finanza_core.workspaces where id=p_workspace and owner_id=u for update;
 if not found then raise exception 'No autorizado' using errcode='42501'; end if;
 select * into prior from finanza_core.pocket_events where id=p_key;
 if found then
  if prior.owner_id<>u or prior.workspace_id<>p_workspace or prior.pocket_id<>p_id or prior.target_cop<>p_target then raise exception 'Identificador reutilizado' using errcode='22023'; end if;
  return p_key;
 end if;
 select * into pocket from finanza_core.pockets where id=p_id and workspace_id=p_workspace and owner_id=u and not archived for update;
 if not found then raise exception 'Bolsillo no disponible' using errcode='42501'; end if;
 select coalesce(sum(amount_cop),0) into balance from finanza_core.entries where account_id=pocket.account_id and workspace_id=p_workspace and owner_id=u;
 select coalesce(sum(reserved_cop),0) into reserved from finanza_core.pockets where account_id=pocket.account_id and workspace_id=p_workspace and owner_id=u and not archived;
 if p_target>pocket.reserved_cop and reserved-pocket.reserved_cop+p_target>balance then raise exception 'El valor supera el saldo disponible'; end if;
 insert into finanza_core.pocket_events(id,workspace_id,owner_id,pocket_id,target_cop,delta_cop) values(p_key,p_workspace,u,p_id,p_target,p_target-pocket.reserved_cop);
 update finanza_core.pockets set reserved_cop=p_target where id=p_id and owner_id=u;
 return p_key;
end $$;

-- Las operaciones existentes serializan por espacio; esta restricción diferida también cubre reversiones.
create function finanza_core.prevent_reserved_overspend() returns trigger
language plpgsql security definer set search_path=pg_catalog,finanza_core,auth,pg_temp as $$
declare held numeric; balance numeric;
begin
 select coalesce(sum(reserved_cop),0) into held from finanza_core.pockets where account_id=new.account_id and workspace_id=new.workspace_id and owner_id=new.owner_id and not archived;
 if held>0 then
  select coalesce(sum(amount_cop),0) into balance from finanza_core.entries where account_id=new.account_id and workspace_id=new.workspace_id and owner_id=new.owner_id;
  if balance<held then raise exception 'La operación usaría dinero reservado en bolsillos'; end if;
 end if;
 return null;
end $$;
create constraint trigger pockets_protect_balance after insert on finanza_core.entries deferrable initially deferred for each row execute function finanza_core.prevent_reserved_overspend();
revoke all on function finanza_core.create_pocket(uuid,uuid,uuid,text),finanza_core.set_pocket_reservation(uuid,uuid,bigint,uuid),finanza_core.prevent_reserved_overspend() from public,anon,authenticated;
grant execute on function finanza_core.create_pocket(uuid,uuid,uuid,text),finanza_core.set_pocket_reservation(uuid,uuid,bigint,uuid) to authenticated;
commit;
