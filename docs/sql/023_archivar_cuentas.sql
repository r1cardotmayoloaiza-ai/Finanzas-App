begin;

-- Archivar cuentas sin alterar saldos ni historial.
create function finanza_core.archive_empty_account(p_workspace uuid,p_account uuid) returns void
language plpgsql security definer set search_path=pg_catalog,finanza_core,auth,pg_temp as $$
declare u uuid:=auth.uid(); balance numeric;
begin
 if u is null then raise exception 'No autorizado' using errcode='42501'; end if;
 perform 1 from finanza_core.workspaces where id=p_workspace and owner_id=u for update;
 if not found then raise exception 'No autorizado' using errcode='42501'; end if;
 perform 1 from finanza_core.accounts where id=p_account and workspace_id=p_workspace and owner_id=u and not archived for update;
 if not found then raise exception 'Cuenta no disponible' using errcode='42501'; end if;
 select coalesce(sum(amount_cop),0) into balance from finanza_core.entries where workspace_id=p_workspace and owner_id=u and account_id=p_account;
 if balance<>0 then raise exception 'La cuenta debe tener saldo cero'; end if;
 if exists(select 1 from finanza_core.pockets where workspace_id=p_workspace and owner_id=u and account_id=p_account and not archived) then raise exception 'Primero archiva los bolsillos vinculados'; end if;
 update finanza_core.accounts set archived=true where id=p_account and workspace_id=p_workspace and owner_id=u;
end $$;
revoke all on function finanza_core.archive_empty_account(uuid,uuid) from public,anon;
grant execute on function finanza_core.archive_empty_account(uuid,uuid) to authenticated;

-- Una deuda archivada deja de figurar como pendiente, pero conserva el libro.
alter table finanza_core.obligations add column archived boolean not null default false;
drop policy obligation_read on finanza_core.obligations;
create policy obligation_read on finanza_core.obligations for select to authenticated using(owner_id=auth.uid() and not archived);

-- Solo se pueden archivar cuotas como parte del archivado de la deuda completa.
create or replace function finanza_core.guard_debt_archive() returns trigger
language plpgsql security definer set search_path=pg_catalog,finanza_core,pg_temp as $$
begin
 if new.archived and not old.archived and exists(
  select 1 from finanza_core.debt_installments d join finanza_core.obligations o
  on o.id=d.obligation_id and o.workspace_id=d.workspace_id and o.owner_id=d.owner_id
  where d.payment_id=old.id and d.workspace_id=old.workspace_id and d.owner_id=old.owner_id and not o.archived
 ) then raise exception 'No se puede archivar una cuota individual'; end if;
 return new;
end $$;

-- No aceptar nuevos apuntes, incluidas reversiones, sobre deudas archivadas.
create function finanza_core.guard_archived_obligation() returns trigger
language plpgsql security definer set search_path=pg_catalog,finanza_core,pg_temp as $$
begin
 if exists(select 1 from finanza_core.obligations o where o.id=new.obligation_id and o.workspace_id=new.workspace_id and o.owner_id=new.owner_id and o.archived)
 then raise exception 'La deuda está archivada'; end if;
 return new;
end $$;
create trigger guard_archived_obligation before insert on finanza_core.obligation_entries
for each row execute function finanza_core.guard_archived_obligation();
revoke all on function finanza_core.guard_archived_obligation() from public,anon,authenticated;

create function finanza_core.archive_debt_plan(p_workspace uuid,p_obligation uuid) returns void
language plpgsql security definer set search_path=pg_catalog,finanza_core,auth,pg_temp as $$
declare u uuid:=auth.uid();
begin
 if u is null then raise exception 'No autorizado' using errcode='42501'; end if;
 perform 1 from finanza_core.workspaces where id=p_workspace and owner_id=u for update;
 if not found then raise exception 'No autorizado' using errcode='42501'; end if;
 perform 1 from finanza_core.obligations where id=p_obligation and workspace_id=p_workspace and owner_id=u and kind='payable' and not archived for update;
 if not found then raise exception 'Deuda no disponible' using errcode='42501'; end if;
 if not exists(select 1 from finanza_core.debt_plans where obligation_id=p_obligation and workspace_id=p_workspace and owner_id=u) then raise exception 'La deuda no tiene plan de cuotas'; end if;
 update finanza_core.obligations set archived=true where id=p_obligation and workspace_id=p_workspace and owner_id=u;
 update finanza_core.scheduled_payments p set archived=true
 where p.workspace_id=p_workspace and p.owner_id=u and not p.archived and exists(
  select 1 from finanza_core.debt_installments d where d.payment_id=p.id and d.workspace_id=p.workspace_id and d.owner_id=p.owner_id and d.obligation_id=p_obligation
 );
end $$;
revoke all on function finanza_core.archive_debt_plan(uuid,uuid) from public,anon;
grant execute on function finanza_core.archive_debt_plan(uuid,uuid) to authenticated;
commit;
