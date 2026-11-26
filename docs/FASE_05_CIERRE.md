# Fase 05: integración y validación

Proyecto autorizado: `nrxzcgdmvyrzhijcygdk`, destinado a desarrollo. No usar datos financieros reales. No volver a ejecutar 001–003 ni 008.

## Estado de migraciones

La comprobación de solo lectura en SQL Editor confirmó inicialmente que 007 y 009 no existían y que `post_operation` y 008 sí. Posteriormente se aplicó 007 en `nrxzcgdmvyrzhijcygdk`: el SQL Editor informó éxito, la Data API respondió y `tests/phase03-supabase.mjs` comprobó persistencia, acentos y aislamiento con los dos usuarios sintéticos. No volver a ejecutar 007 ni las migraciones anteriores. La tabla y las funciones 009 siguen sin estar disponibles; no se ha aplicado 009.

007 depende de `auth.users`, `auth.uid()` y `finanza_core`. 009 depende de 001–003 y de `post_operation`; no depende de 007 ni altera la 008. Ambos scripts contienen una transacción y crean objetos nuevos; no son reejecutables. La 009 sigue siendo candidata: pasó pruebas aisladas con autenticación simulada, incluyendo paginación combinada y búsqueda de reversiones por el contacto del movimiento original, pero aún necesita revisión de seguridad, concurrencia real y validación Cloud. No aplicar a producción ni asumir que está lista para datos reales.

La función con privilegios de escritura de 009 se prepara en `finanza_internal05`, con `search_path` vacío y comprobaciones explícitas; la función en `finanza_core` es `SECURITY INVOKER`. `finanza_internal05` debe mantenerse fuera de **Exposed schemas**. El rol autenticado necesita `USAGE` y `EXECUTE` sobre la función interna para que funcione el intermediario; la función interna comprueba usuario y espacio en cada llamada. `anon` no recibe esos permisos. Esta separación sigue la orientación de [Supabase sobre funciones y seguridad](https://supabase.com/docs/guides/database/functions) y [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security). Verificar que el esquema interno no exista ni esté expuesto antes de aplicar.

## Verificación y aplicación controlada

1. Abrir SQL Editor del proyecto de desarrollo `nrxzcgdmvyrzhijcygdk` y ejecutar únicamente `009_preflight_solo_lectura.sql`. Guardar el resultado.
2. 007 ya se aplicó en este proyecto: no volver a ejecutarla. Comprobar políticas, columnas y permisos efectivos si hay dudas.
3. No aplicar 009 hasta completar la revisión y las pruebas de concurrencia. Si todos los indicadores de 009 son falsos y se valida la candidata, ejecutar una sola vez el contenido completo de `009_detalle_movimientos_candidata.sql`. Si hay algún objeto existente, no reejecutar: investigar su estado y preparar una migración correctiva.
4. Verificar RLS, propietarios y permisos efectivos: lectura y ejecución solo para `authenticated` según lo previsto; ninguna escritura directa de detalles y ningún permiso para `anon`. Comprobar que PostgREST identifica las funciones sin ampliar permisos a `anon`.
5. Ejecutar `node --env-file=.env tests/phase03-supabase.mjs` para 007 y `node --env-file=.env tests/phase05-details-cloud.mjs` para 009. La segunda prueba comprueba disponibilidad antes de crear datos y después conserva espacios, cuenta, categoría, contacto y movimiento sintéticos.

La consulta previa y los scripts SQL no contienen credenciales. No compartir contraseñas, claves privadas ni resultados con información sensible por chat. La reversión de una migración sobre datos requiere un plan revisado; no eliminar objetos o datos para reintentar.

## Avance de interfaz

Se prepararon la asociación transaccional de categoría, contacto, fuente y notas, y los filtros combinados mediante RPC. Si 009 no está disponible, la interfaz oculta las asociaciones y los filtros que dependen de ella. La ficha de contacto muestra obligaciones y sus asientos reales, y una lista de abonos; tipos de contacto, ventas, compras, documentos, subcategorías y datos adicionales no cuentan con soporte verificado. Las funciones nuevas siguen pendientes de prueba de extremo a extremo Cloud y entre dispositivos.
