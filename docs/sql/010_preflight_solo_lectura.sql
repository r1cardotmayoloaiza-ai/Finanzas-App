-- Solo lectura: ejecutar exclusivamente en finanza-dev antes de 010.
select current_database() as base,
 to_regnamespace('finanza_core') is not null as esquema_core,
 to_regnamespace('finanza_internal06') is not null as esquema_ya_existe,
 to_regclass('finanza_core.obligations') is not null as obligaciones,
 to_regclass('finanza_core.operations') is not null as operaciones,
 to_regclass('finanza_core.obligation_entries') is not null as asientos_obligacion,
 to_regclass('finanza_core.audit_events') is not null as auditoria,
 to_regclass('finanza_core.obligation_openings') is not null as tabla_010_ya_existe,
 to_regprocedure('finanza_core.create_existing_obligation(uuid,uuid,text,text,uuid,bigint,bigint,date,text)') is not null as funcion_010_ya_existe,
 to_regprocedure('finanza_core.post_operation(uuid,uuid,text,uuid,bigint,date,text,uuid,uuid,bigint,uuid)') is not null as libro;
