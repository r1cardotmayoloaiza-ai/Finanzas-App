-- CANDIDATO DE DESARROLLO. SECURITY DEFINER es necesario porque no se conceden escrituras directas.
-- Ejecutar solo con propietario controlado; auth.uid() se valida y todas las referencias se limitan al propietario y espacio.
begin;
create function finanza_core.create_workspace(p_name text) returns uuid
language plpgsql security definer set search_path = pg_catalog, finanza_core, auth, pg_temp as $$
declare v_user uuid := auth.uid(); v_id uuid;
begin
 if v_user is null then raise exception 'No autorizado' using errcode='42501'; end if;
 insert into finanza_core.workspaces(owner_id,name) values(v_user,p_name) returning id into v_id;
 return v_id;
end $$;

create function finanza_core.create_account(p_workspace uuid,p_name text,p_kind text) returns uuid
language plpgsql security definer set search_path = pg_catalog, finanza_core, auth, pg_temp as $$
declare v_user uuid := auth.uid(); v_id uuid;
begin
 if v_user is null or not exists(select 1 from finanza_core.workspaces where id=p_workspace and owner_id=v_user) then raise exception 'No autorizado' using errcode='42501'; end if;
 insert into finanza_core.accounts(workspace_id,owner_id,name,kind) values(p_workspace,v_user,p_name,p_kind) returning id into v_id;
 return v_id;
end $$;

create function finanza_core.create_obligation(p_workspace uuid,p_kind text,p_description text,p_contact uuid default null) returns uuid
language plpgsql security definer set search_path = pg_catalog, finanza_core, auth, pg_temp as $$
declare v_user uuid := auth.uid(); v_id uuid;
begin
 if v_user is null or not exists(select 1 from finanza_core.workspaces where id=p_workspace and owner_id=v_user) then raise exception 'No autorizado' using errcode='42501'; end if;
 insert into finanza_core.obligations(workspace_id,owner_id,kind,description,contact_id) values(p_workspace,v_user,p_kind,p_description,p_contact) returning id into v_id;
 return v_id;
end $$;

create function finanza_core.post_operation(p_workspace uuid,p_key uuid,p_kind text,p_account uuid,p_amount bigint,p_date date,p_description text,p_destination uuid default null,p_obligation uuid default null,p_interest bigint default 0,p_reverses uuid default null) returns uuid
language plpgsql security definer set search_path = pg_catalog, finanza_core, auth, pg_temp as $$
declare v_user uuid := auth.uid(); v_id uuid; v_existing finanza_core.operations%rowtype; v_original finanza_core.operations%rowtype; v_payload jsonb; v_principal bigint; v_balance numeric; v_ob_kind text;
begin
 if v_user is null then raise exception 'No autorizado' using errcode='42501'; end if;
 -- Serialize operations per workspace, including duplicate retries and obligation balances.
 perform 1 from finanza_core.workspaces where id=p_workspace and owner_id=v_user for update;
 if not found then raise exception 'No autorizado' using errcode='42501'; end if;
 if p_key is null or p_date is null or p_description is null or length(btrim(p_description)) not between 1 and 500 then raise exception 'Datos inválidos'; end if;
 if p_date > (statement_timestamp() at time zone 'America/Bogota')::date then raise exception 'No se permiten operaciones confirmadas con fecha futura'; end if;
 v_payload := jsonb_build_object('kind',p_kind,'account',p_account,'amount',p_amount,'date',p_date,'description',p_description,'destination',p_destination,'obligation',p_obligation,'interest',p_interest,'reverses',p_reverses);
 select * into v_existing from finanza_core.operations where workspace_id=p_workspace and owner_id=v_user and idempotency_key=p_key;
 if found then if v_existing.payload <> v_payload then raise exception 'La clave de idempotencia ya se utilizó con otros datos'; end if; return v_existing.id; end if;
 if p_kind not in ('opening','income','expense','transfer','adjustment_in','adjustment_out','loan_received','loan_given','loan_repayment','debt_payment','card_purchase','card_payment','reversal') then raise exception 'Tipo inválido'; end if;
 if p_kind='reversal' then
  if p_reverses is null or p_account is not null or p_amount is not null or p_destination is not null or p_obligation is not null or coalesce(p_interest,0)<>0 then raise exception 'Reversión inválida'; end if;
  select * into v_original from finanza_core.operations where id=p_reverses and workspace_id=p_workspace and owner_id=v_user;
  if not found or v_original.kind='reversal' then raise exception 'Operación original inválida'; end if;
  if p_date < v_original.occurred_on then raise exception 'La reversión no puede ser anterior a la operación original'; end if;
  if exists(select 1 from finanza_core.obligation_entries original join finanza_core.obligation_entries later on later.obligation_id=original.obligation_id and later.workspace_id=original.workspace_id and later.owner_id=original.owner_id join finanza_core.operations op on op.id=later.operation_id and op.workspace_id=later.workspace_id and op.owner_id=later.owner_id where original.operation_id=p_reverses and op.occurred_on>p_date) then raise exception 'La fecha de reversión precede a movimientos posteriores de la obligación'; end if;
  if exists(select 1 from finanza_core.entries original join finanza_core.accounts card on card.id=original.account_id and card.workspace_id=original.workspace_id and card.owner_id=original.owner_id and card.kind='credit_card' join finanza_core.entries later on later.account_id=card.id and later.workspace_id=card.workspace_id and later.owner_id=card.owner_id join finanza_core.operations op on op.id=later.operation_id and op.workspace_id=later.workspace_id and op.owner_id=later.owner_id where original.operation_id=p_reverses and op.occurred_on>p_date) then raise exception 'La fecha de reversión precede a movimientos posteriores de la tarjeta'; end if;
  if exists(select 1 from finanza_core.operations where reverses_id=p_reverses and workspace_id=p_workspace and owner_id=v_user) then raise exception 'Operación ya revertida'; end if;
  -- Prevent a reversal from making an obligation negative after later payments.
  if exists(select 1 from finanza_core.obligation_entries x where x.operation_id=p_reverses and (select coalesce(sum(y.principal_cop),0) from finanza_core.obligation_entries y where y.obligation_id=x.obligation_id and y.workspace_id=p_workspace and y.owner_id=v_user)-x.principal_cop < 0) then raise exception 'La reversión dejaría una obligación negativa'; end if;
  if exists(select 1 from finanza_core.entries x join finanza_core.accounts a on a.id=x.account_id and a.workspace_id=x.workspace_id and a.owner_id=x.owner_id where x.operation_id=p_reverses and a.kind='credit_card' group by x.account_id having (select coalesce(sum(y.amount_cop),0) from finanza_core.entries y where y.account_id=x.account_id and y.workspace_id=p_workspace and y.owner_id=v_user)-sum(x.amount_cop)>0) then raise exception 'La reversión dejaría la tarjeta con saldo a favor'; end if;
 else
  if p_reverses is not null or p_amount is null or p_amount<=0 or p_amount>9007199254740991 or p_interest is null or p_interest<0 or p_interest>p_amount then raise exception 'Importe inválido'; end if;
  if not exists(select 1 from finanza_core.accounts where id=p_account and workspace_id=p_workspace and owner_id=v_user and not archived and ((p_kind='card_purchase' and kind='credit_card') or (p_kind<>'card_purchase' and kind<>'credit_card'))) then raise exception 'Cuenta inválida'; end if;
  if p_kind='opening' and exists(select 1 from finanza_core.entries e join finanza_core.operations op on op.id=e.operation_id and op.workspace_id=e.workspace_id and op.owner_id=e.owner_id where e.account_id=p_account and e.workspace_id=p_workspace and e.owner_id=v_user and op.kind='opening') then raise exception 'La cuenta ya tiene saldo inicial'; end if;
  if p_kind in ('transfer','card_payment') then
   if p_account=p_destination or not exists(select 1 from finanza_core.accounts where id=p_destination and workspace_id=p_workspace and owner_id=v_user and not archived and ((p_kind='transfer' and kind<>'credit_card') or (p_kind='card_payment' and kind='credit_card'))) then raise exception 'Destino inválido'; end if;
   if p_kind='card_payment' and p_amount > -(select coalesce(sum(amount_cop),0) from finanza_core.entries where account_id=p_destination and workspace_id=p_workspace and owner_id=v_user) then raise exception 'El pago excede la obligación de la tarjeta'; end if;
  elsif p_destination is not null then raise exception 'Destino no permitido'; end if;
  if p_kind in ('card_purchase','card_payment') and exists(select 1 from finanza_core.entries e join finanza_core.operations op on op.id=e.operation_id and op.workspace_id=e.workspace_id and op.owner_id=e.owner_id where e.account_id=(case when p_kind='card_purchase' then p_account else p_destination end) and e.workspace_id=p_workspace and e.owner_id=v_user and op.occurred_on>p_date) then raise exception 'La fecha precede a movimientos posteriores de la tarjeta'; end if;
  if p_kind in ('loan_received','loan_given','loan_repayment','debt_payment') then
   select kind into v_ob_kind from finanza_core.obligations where id=p_obligation and workspace_id=p_workspace and owner_id=v_user;
   if not found or v_ob_kind <> (case when p_kind in ('loan_received','debt_payment') then 'payable' else 'receivable' end) then raise exception 'Obligación inválida'; end if;
   if exists(select 1 from finanza_core.obligation_entries e join finanza_core.operations op on op.id=e.operation_id and op.workspace_id=e.workspace_id and op.owner_id=e.owner_id where e.obligation_id=p_obligation and e.workspace_id=p_workspace and e.owner_id=v_user and op.occurred_on>p_date) then raise exception 'La fecha precede a movimientos posteriores de la obligación'; end if;
   if p_kind <> 'debt_payment' and p_interest<>0 then raise exception 'Interés no permitido'; end if;
   v_principal := p_amount-p_interest;
   if v_principal<=0 then raise exception 'El capital debe ser positivo'; end if;
   if p_kind in ('loan_repayment','debt_payment') then
    select coalesce(sum(principal_cop),0) into v_balance from finanza_core.obligation_entries where obligation_id=p_obligation and workspace_id=p_workspace and owner_id=v_user;
    if v_principal>v_balance then raise exception 'El abono excede el saldo pendiente'; end if;
   end if;
  elsif p_obligation is not null or p_interest<>0 then raise exception 'Obligación o interés no permitido'; end if;
 end if;
 insert into finanza_core.operations(workspace_id,owner_id,idempotency_key,payload,kind,reverses_id,description,occurred_on) values(p_workspace,v_user,p_key,v_payload,p_kind,p_reverses,p_description,p_date) returning id into v_id;
 if p_kind='reversal' then
  insert into finanza_core.entries(operation_id,account_id,workspace_id,owner_id,amount_cop) select v_id,account_id,workspace_id,owner_id,-amount_cop from finanza_core.entries where operation_id=p_reverses;
  insert into finanza_core.obligation_entries(operation_id,obligation_id,workspace_id,owner_id,principal_cop) select v_id,obligation_id,workspace_id,owner_id,-principal_cop from finanza_core.obligation_entries where operation_id=p_reverses;
 else
  insert into finanza_core.entries(operation_id,account_id,workspace_id,owner_id,amount_cop) values(v_id,p_account,p_workspace,v_user,case when p_kind in ('expense','transfer','adjustment_out','loan_given','debt_payment','card_purchase','card_payment') then -p_amount else p_amount end);
  if p_kind in ('transfer','card_payment') then insert into finanza_core.entries(operation_id,account_id,workspace_id,owner_id,amount_cop) values(v_id,p_destination,p_workspace,v_user,p_amount); end if;
  if p_kind in ('loan_received','loan_given','loan_repayment','debt_payment') then insert into finanza_core.obligation_entries(operation_id,obligation_id,workspace_id,owner_id,principal_cop) values(v_id,p_obligation,p_workspace,v_user,case when p_kind in ('loan_repayment','debt_payment') then -v_principal else v_principal end); end if;
 end if;
 return v_id;
end $$;

revoke all on all functions in schema finanza_core from public, anon, authenticated;
-- La migración 003 instala auditoría antes de habilitar estas funciones para clientes.
commit;
