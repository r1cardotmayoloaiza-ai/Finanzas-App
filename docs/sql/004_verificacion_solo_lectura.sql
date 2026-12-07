-- Ejecutar tras 001–003 en finanza-dev; solo metadatos, no muestra datos privados.
select n.nspname as esquema, c.relname as tabla, pg_get_userbyid(c.relowner) as propietario,
       c.relrowsecurity as rls_habilitado,
       has_table_privilege('anon',c.oid,'SELECT') as anon_select,
       has_table_privilege('authenticated',c.oid,'SELECT') as authenticated_select,
       has_table_privilege('authenticated',c.oid,'INSERT') as authenticated_insert,
       has_table_privilege('authenticated',c.oid,'UPDATE') as authenticated_update,
       has_table_privilege('authenticated',c.oid,'DELETE') as authenticated_delete
from pg_class c join pg_namespace n on n.oid=c.relnamespace
where n.nspname='finanza_core' and c.relkind in ('r','p') order by c.relname;

select p.oid::regprocedure as funcion, pg_get_userbyid(p.proowner) as propietario,
       p.prosecdef as security_definer, p.proconfig as configuracion,
       exists(select 1 from aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl where acl.grantee=0 and acl.privilege_type='EXECUTE') as public_ejecuta,
       has_function_privilege('anon',p.oid,'EXECUTE') as anon_ejecuta,
       has_function_privilege('authenticated',p.oid,'EXECUTE') as authenticated_ejecuta
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname='finanza_core' order by p.proname;

select has_schema_privilege('anon','finanza_core','USAGE') as anon_uso,
       has_schema_privilege('authenticated','finanza_core','USAGE') as authenticated_uso,
       has_schema_privilege('authenticated','finanza_core','CREATE') as authenticated_crea;

-- Privilegios predeterminados declarados para el propietario de las funciones.
select pg_get_userbyid(d.defaclrole) as propietario,
       coalesce(n.nspname,'<global>') as esquema, d.defaclobjtype as tipo, d.defaclacl as privilegios
from pg_default_acl d left join pg_namespace n on n.oid=d.defaclnamespace
where d.defaclrole in (select p.proowner from pg_proc p join pg_namespace s on s.oid=p.pronamespace where s.nspname='finanza_core')
  and (d.defaclnamespace=0 or n.nspname='finanza_core') order by propietario,esquema,tipo;
