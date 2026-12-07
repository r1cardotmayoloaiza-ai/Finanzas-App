do $$ begin
 if (select count(*) from finanza_core.operations where idempotency_key='44444444-4444-4444-8444-444444444444')<>1 then raise exception 'Concurrent duplicate operation'; end if;
 if (select count(*) from finanza_core.entries where workspace_id='11111111-1111-4111-8111-111111111111')<>2 then raise exception 'Concurrent duplicate entries'; end if;
 if (select sum(amount_cop) from finanza_core.entries where workspace_id='11111111-1111-4111-8111-111111111111')<>0 then raise exception 'Transfer does not balance'; end if;
end $$;
