# Aplicación controlada: finanza-dev

No ejecutar en producción. Antes de cualquier cambio, abrir el panel de Supabase y comprobar que el proyecto seleccionado sea el proyecto exclusivo `finanza-dev` y que su referencia coincida con `SUPABASE_DEV_PROJECT_REF` del `.env` local. No compartir el archivo ni las claves. La etiqueta `PRODUCTION` puede referirse a la rama principal del proyecto; verificar el proyecto, no inferirlo por esa etiqueta.

## 1. Comprobación sin escritura

En SQL Editor → New query, pegar el contenido íntegro de `000_preflight_solo_lectura.sql` y pulsar Run. Resultado esperado: `esquema_finanza_core_existe = false`, `esquema_auth_existe = true`, `funcion_auth_uid_existe = true`; la lista de roles contiene `anon` y `authenticated`; las dos listas de objetos y funciones de `finanza_core` están vacías. Si no coincide, detenerse y compartir solamente nombres de objetos, roles y mensajes de error, sin datos de usuarios ni claves. No aplicar si el esquema ya existe: los scripts no son idempotentes y no se deben borrar objetos para hacerlos pasar.

## 2. Antes de aplicar

El panel no muestra copias disponibles; no se ha verificado una restauración. Confirmar antes de aplicar que el proyecto es exclusivamente de desarrollo y que no contiene información que se necesite conservar. Si contiene información que deba preservarse, obtener y verificar una copia recuperable antes de continuar. Estos scripts son aditivos y contienen transacciones por archivo, pero una restauración o reversión que elimine datos requiere una estrategia específica. Si 001 termina y 002 falla, 001 ya está confirmado: no repetirlo ni eliminarlo; informar el error para preparar una migración correctiva.

## 3. Orden propuesto para prueba de desarrollo

Si el preflight coincide y se ha confirmado la copia, ejecutar cada archivo completo y por separado, en este orden: `001_core.sql`, `002_operaciones.sql`, `003_catalogos_auditoria.sql`. Cada archivo debe finalizar sin error y con `COMMIT`. Detenerse ante cualquier error. No ejecutar el antiguo `01_finanza_dev_borrador.sql` ni `tests/000_stub_local.sql` en Supabase.

Se concede `USAGE` del esquema y `SELECT` bajo RLS a `authenticated`; no se conceden escrituras directas. Se concede ejecución a `authenticated` de las funciones definidas; `PUBLIC` y `anon` no reciben ejecución. Las funciones SECURITY DEFINER serán propiedad del rol que las cree: comprobar que sea un rol administrativo controlado, sin entregar su credencial a la aplicación.

Las funciones de escritura no reciben permiso de ejecución hasta que 003 instala el disparador de auditoría y termina correctamente. No exponer el esquema en Data API durante la aplicación.

## 4. Después de aplicar

Ejecutar nuevamente el preflight para inspeccionar objetos y propietarios. Verificar RLS y privilegios, y crear dos usuarios exclusivamente sintéticos antes de ejecutar `tests/007_supabase_aislamiento.sql` con sus UUID, en una transacción con rollback. Esa prueba por SQL Editor simula claims y no sustituye pruebas de JWT y PostgREST desde clientes reales. No exponer `finanza_core` en Data API ni conectar el frontend hasta verificar configuración, aislamiento y que solo los recursos necesarios son accesibles. Ninguna de estas comprobaciones ha sido realizada aún en Supabase Cloud.

Ejecutar también `004_verificacion_solo_lectura.sql`: todas las tablas deben tener RLS activado, `anon_select=false` y permisos INSERT/UPDATE/DELETE de `authenticated=false`; `anon_uso=false`, `authenticated_uso=true` y `authenticated_crea=false`. En funciones, `public_ejecuta=false` y `anon_ejecuta=false`; las funciones SECURITY DEFINER deben mostrar el propietario administrativo esperado y `search_path=pg_catalog, finanza_core, auth, pg_temp`. La función interna `audit_operation` no debe poder ejecutarse desde authenticated. Si algo difiere, detenerse.

El control de fechas usa la fecha de Bogotá: no acepta operaciones confirmadas futuras ni reversiones anteriores al original. Para obligaciones y tarjetas, una operación retroactiva anterior a otra ya registrada se rechaza; operaciones del mismo día se ordenan por registro, no por hora económica. El módulo de programación todavía no existe.

En PostgreSQL la ausencia de un registro de privilegios predeterminados **no** significa que futuras funciones sean privadas: por defecto PUBLIC puede recibir EXECUTE. No se cambió la configuración predeterminada global de `postgres` porque afectaría a otros esquemas. Cada futura migración debe crear funciones y revocar PUBLIC/anon dentro de la misma transacción, conceder solo los permisos necesarios y ejecutar esta comprobación.

Una vez revisada la exposición deliberada de `finanza_core` en Data API, la prueba `tests/supabase-isolation.mjs` utiliza dos usuarios sintéticos confirmados mediante variables `FINANZA_TEST_EMAIL_A`, `FINANZA_TEST_PASSWORD_A`, `FINANZA_TEST_EMAIL_B`, `FINANZA_TEST_PASSWORD_B` y las variables de conexión del proyecto. No guardar las contraseñas en Git ni compartirlas. Ejecutar `node --env-file=.env tests/supabase-isolation.mjs` solo con esas variables definidas de forma segura. La prueba crea espacios y cuentas sintéticas persistentes y, si falla a mitad, puede dejar registros de prueba; no elimina datos. La prueba no se ha ejecutado aún en Cloud.
