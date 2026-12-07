# Fase 05: integración y validación

Proyecto autorizado: `nrxzcgdmvyrzhijcygdk`, destinado a desarrollo. No usar datos financieros reales. No volver a ejecutar 001–003 ni 008.

## Estado de migraciones

La comprobación de solo lectura en SQL Editor confirmó inicialmente que 007 y 009 no existían y que `post_operation` y 008 sí. Posteriormente se aplicó 007 en `nrxzcgdmvyrzhijcygdk`: el SQL Editor informó éxito, la Data API respondió y `tests/phase03-supabase.mjs` comprobó persistencia, acentos y aislamiento con los dos usuarios sintéticos. No volver a ejecutar 007 ni las migraciones anteriores. La migración 009 también se aplicó una sola vez en finanza-dev tras la autorización del usuario y el resultado de éxito del SQL Editor. No volver a ejecutarla.

007 depende de `auth.users`, `auth.uid()` y `finanza_core`. 009 depende de 001–003 y de `post_operation`; no depende de 007 ni altera la 008. Ambos scripts contienen una transacción y crean objetos nuevos; no son reejecutables. La 009 pasó pruebas aisladas y pruebas reales de concurrencia, idempotencia, RLS, filtros, reversión y conciliación con usuarios sintéticos en Cloud. No aplicar a producción ni asumir que está lista para datos reales.

La función con privilegios de escritura de 009 se prepara en `finanza_internal05`, con `search_path` vacío y comprobaciones explícitas; la función en `finanza_core` es `SECURITY INVOKER`. `finanza_internal05` debe mantenerse fuera de **Exposed schemas**. El rol autenticado necesita `USAGE` y `EXECUTE` sobre la función interna para que funcione el intermediario; la función interna comprueba usuario y espacio en cada llamada. `anon` no recibe esos permisos. Esta separación sigue la orientación de [Supabase sobre funciones y seguridad](https://supabase.com/docs/guides/database/functions) y [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security). Se verificó que el esquema interno no está expuesto: Data API respondió PGRST106.

## Verificaciones realizadas

- `tests/phase03-supabase.mjs`: persistencia y aislamiento de 007 con dos usuarios sintéticos.
- `tests/phase05-detail-sql.mjs`: pruebas SQL aisladas con autenticación simulada.
- `tests/phase05-details-cloud.mjs`: dos usuarios, RLS, bloqueo de escrituras directas y acceso anónimo, solicitudes concurrentes, idempotencia, filtros, reversión y conciliación. La prueba conserva datos sintéticos.
- `tests/phase05-schema-cloud.mjs`: el esquema interno no está expuesto en Data API.
- `tests/phase05-detailed-browser.mjs`: ingreso con categoría y contacto, filtros y ficha, persistencia entre Chrome y Edge, cierre de sesión y aislamiento del segundo usuario. Se ejecutó con la aplicación local conectada al proyecto Cloud de desarrollo; no verifica el despliegue Preview.

007, 008 y 009 ya están aplicadas en finanza-dev; no repetirlas. Para cambios posteriores usar migraciones nuevas, revisadas y no destructivas. No compartir credenciales ni eliminar datos para reintentar.

## Avance de interfaz

Se prepararon la asociación transaccional de categoría, contacto, fuente y notas, y los filtros combinados mediante RPC. Si 009 no está disponible, la interfaz oculta las asociaciones y los filtros que dependen de ella. La ficha de contacto muestra obligaciones y sus asientos reales, y una lista de abonos; tipos de contacto, ventas, compras, documentos, subcategorías y datos adicionales no cuentan con soporte verificado. La prueba automatizada valida el flujo descrito en dos navegadores locales; sigue pendiente verificarlo en el Preview de Vercel y en dispositivos físicos.
