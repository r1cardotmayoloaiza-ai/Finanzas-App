import { readFile, writeFile } from 'node:fs/promises';

// Preparación revisable: no se conecta a ninguna base de datos.
const parts = [];
for (const name of ['001_core.sql', '002_operaciones.sql', '003_catalogos_auditoria.sql', '007_perfiles_onboarding_dev.sql', '008_ingresos_esperados_candidata.sql', '009_detalle_movimientos_candidata.sql']) {
  const text = await readFile(`docs/sql/${name}`, 'utf8');
  const begins = [...text.matchAll(/^begin;\s*$/gmi)].length;
  const commits = [...text.matchAll(/^commit;\s*$/gmi)].length;
  if (begins !== 1 || commits !== 1) throw new Error(`Transacciones inesperadas en ${name}`);
  parts.push(`\n-- Contenido de ${name}, adaptado a la transacción común.\n${text.replace(/^begin;\s*$/mi, '').replace(/^commit;\s*$/mi, '')}`);
}
const before = `-- PROPUESTA PARA REVISIÓN: no ejecutar sin verificar destino, respaldo y autorización.\n-- Instala 001-003 y 007-009; no activa Google ni expone la Data API.\n-- No instala archivos, reservas, ni 010-011.\nbegin;\ndo $$ begin\n if to_regnamespace('finanza_core') is not null or to_regnamespace('finanza_internal05') is not null then raise exception 'Un esquema de FINANZA ya existe; detener'; end if;\n if to_regprocedure('auth.uid()') is null then raise exception 'auth.uid no disponible'; end if;\nend $$;\n`;
const after = `\n-- La instalación completa se cancela si alguna verificación falla.\ndo $$ declare failures integer; begin\n select count(*) into failures from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='finanza_core' and c.relkind in ('r','p') and (not c.relrowsecurity or has_table_privilege('anon',c.oid,'SELECT') or has_table_privilege('authenticated',c.oid,'DELETE') or (c.relname <> 'onboarding_preferences' and (has_table_privilege('authenticated',c.oid,'INSERT') or has_table_privilege('authenticated',c.oid,'UPDATE'))));\n if failures <> 0 then raise exception 'Tablas con permisos o RLS inesperados: %', failures; end if;\n select count(*) into failures from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('finanza_core','finanza_internal05') and has_function_privilege('anon',p.oid,'EXECUTE');\n if failures <> 0 then raise exception 'Funciones ejecutables por anon: %', failures; end if;\n if has_schema_privilege('anon','finanza_core','USAGE') or has_schema_privilege('authenticated','finanza_core','CREATE') or has_schema_privilege('anon','finanza_internal05','USAGE') or has_schema_privilege('authenticated','finanza_internal05','CREATE') then raise exception 'Permisos de esquema inesperados'; end if;\nend $$;\ncommit;\n`;
await writeFile('docs/sql/100_produccion_base_propuesta.sql', before + parts.join('\n') + after);
console.log('Propuesta local generada: docs/sql/100_produccion_base_propuesta.sql');
