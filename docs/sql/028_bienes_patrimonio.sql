begin;
create table finanza_core.material_assets (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null,
 owner_id uuid not null default auth.uid(),
 kind text not null check(kind in ('car','motorcycle','property','other')),
 name text not null check(length(btrim(name)) between 1 and 120),
 details text not null default '' check(length(details)<=200),
 value_cop bigint not null check(value_cop between 0 and 9000000000000),
 valued_on date not null default (now() at time zone 'America/Bogota')::date,
 archived boolean not null default false,
 created_at timestamptz not null default now(),
 foreign key(workspace_id,owner_id) references finanza_core.workspaces(id,owner_id)
);
alter table finanza_core.material_assets enable row level security;
create policy material_assets_read on finanza_core.material_assets for select to authenticated using(owner_id=auth.uid());
create policy material_assets_insert on finanza_core.material_assets for insert to authenticated with check(owner_id=auth.uid() and exists(select 1 from finanza_core.workspaces w where w.id=workspace_id and w.owner_id=auth.uid()));
create policy material_assets_update on finanza_core.material_assets for update to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid() and exists(select 1 from finanza_core.workspaces w where w.id=workspace_id and w.owner_id=auth.uid()));
revoke all on finanza_core.material_assets from public,anon,authenticated;
grant select,insert,update on finanza_core.material_assets to authenticated;
create index material_assets_workspace_idx on finanza_core.material_assets(workspace_id,owner_id) where not archived;
commit;
