-- Solo metadatos; no modifica la base ni devuelve datos de usuarios.
select jsonb_pretty(jsonb_build_object(
  'esquema', (
    select jsonb_build_object(
      'propietario', pg_get_userbyid(n.nspowner),
      'anon_usage', has_schema_privilege('anon', n.oid, 'USAGE'),
      'authenticated_usage', has_schema_privilege('authenticated', n.oid, 'USAGE'),
      'authenticated_create', has_schema_privilege('authenticated', n.oid, 'CREATE'))
    from pg_namespace n where n.nspname = 'finanza_core'
  ),
  'tablas', coalesce((
    select jsonb_agg(jsonb_build_object(
      'nombre', c.relname, 'propietario', pg_get_userbyid(c.relowner),
      'rls', c.relrowsecurity, 'rls_forzada', c.relforcerowsecurity,
      'anon_select', has_table_privilege('anon', c.oid, 'SELECT'),
      'authenticated_select', has_table_privilege('authenticated', c.oid, 'SELECT'),
      'authenticated_insert', has_table_privilege('authenticated', c.oid, 'INSERT'),
      'authenticated_update', has_table_privilege('authenticated', c.oid, 'UPDATE'),
      'authenticated_delete', has_table_privilege('authenticated', c.oid, 'DELETE')) order by c.relname)
    from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='finanza_core' and c.relkind in ('r','p')
  ), '[]'::jsonb),
  'politicas', coalesce((
    select jsonb_agg(jsonb_build_object(
      'tabla', tablename, 'nombre', policyname, 'permisiva', permissive,
      'roles', roles, 'comando', cmd, 'condicion', qual, 'control', with_check)
      order by tablename, policyname)
    from pg_policies where schemaname='finanza_core'
  ), '[]'::jsonb),
  'funciones', coalesce((
    select jsonb_agg(jsonb_build_object(
      'nombre', p.oid::regprocedure::text, 'propietario', pg_get_userbyid(p.proowner),
      'security_definer', p.prosecdef, 'configuracion', p.proconfig,
      'public_execute', exists(select 1 from aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a where a.grantee=0 and a.privilege_type='EXECUTE'),
      'anon_execute', has_function_privilege('anon',p.oid,'EXECUTE'),
      'authenticated_execute', has_function_privilege('authenticated',p.oid,'EXECUTE')) order by p.proname)
    from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='finanza_core'
  ), '[]'::jsonb),
  'privilegios_predeterminados', coalesce((
    select jsonb_agg(jsonb_build_object(
      'propietario', pg_get_userbyid(d.defaclrole), 'esquema', coalesce(n.nspname,'<global>'),
      'tipo', d.defaclobjtype, 'permisos', d.defaclacl::text) order by pg_get_userbyid(d.defaclrole), n.nspname)
    from pg_default_acl d left join pg_namespace n on n.oid=d.defaclnamespace
    where d.defaclrole in (select p.proowner from pg_proc p join pg_namespace s on s.oid=p.pronamespace where s.nspname='finanza_core')
      and (d.defaclnamespace=0 or n.nspname='finanza_core')
  ), '[]'::jsonb)
)) as verificacion_finanza;
