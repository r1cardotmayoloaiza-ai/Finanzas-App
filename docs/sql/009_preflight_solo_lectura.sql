-- Solo lectura. Ejecutar únicamente en el proyecto de desarrollo autorizado.
select current_database() as base,
       to_regclass('finanza_core.onboarding_preferences') is not null as tabla_007_existe,
       to_regclass('finanza_core.operation_details') is not null as tabla_009_existe,
       to_regnamespace('finanza_internal05') is not null as esquema_interno_existe,
       to_regprocedure('finanza_core.post_detailed_movement(uuid,uuid,text,uuid,bigint,date,text,uuid,uuid,text,text,text)') is not null as funcion_detalle_existe,
       to_regprocedure('finanza_core.search_movements(uuid,text,date,date,text,uuid,uuid,uuid,text,integer,integer)') is not null as funcion_busqueda_existe,
       to_regprocedure('finanza_core.post_operation(uuid,uuid,text,uuid,bigint,date,text,uuid,uuid,bigint,uuid)') is not null as funcion_libro_existe,
       to_regclass('finanza_core.expected_incomes') is not null as tabla_008_existe;
