-- SOLO METADATOS. Ejecutar en SQL Editor después de comprobar que el panel es finanza-dev.
-- No muestra filas de usuarios ni información financiera. No modifica la base de datos.
select current_database() as base, current_user as rol_editor,
       to_regnamespace('finanza_core') is not null as esquema_finanza_core_existe,
       to_regnamespace('auth') is not null as esquema_auth_existe,
       to_regprocedure('auth.uid()') is not null as funcion_auth_uid_existe;

select rolname from pg_roles where rolname in ('anon','authenticated') order by rolname;

-- Si ya existe el esquema, mostrar únicamente nombres/tipos/propietarios de sus objetos.
select n.nspname as esquema, c.relname as objeto, c.relkind as tipo,
       pg_get_userbyid(c.relowner) as propietario
from pg_class c join pg_namespace n on n.oid=c.relnamespace
where n.nspname='finanza_core' order by c.relname;

select n.nspname as esquema, p.proname as funcion,
       pg_get_userbyid(p.proowner) as propietario, p.prosecdef as security_definer
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname='finanza_core' order by p.proname;
