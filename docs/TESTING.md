# Pruebas

## Fase 02 — comprobaciones de interfaz

`tests/phase02-visual.mjs` pasó en Chrome con usuario sintético: acceso privado, preferencias, ocultación visual de importes, menú móvil, selección rápida de ingreso y comprobación de desbordamiento en anchos de 320, 390, 768, 1024 y 1440 píxeles. Genera capturas locales en `docs/capturas-fase-02`. No constituye una auditoría WCAG completa ni prueba todos los flujos o navegadores.

`tests/browser-smoke.mjs` pasó para acceso, creación de cuenta sintética, recarga, segundo contexto del mismo navegador, aislamiento visible, descarga del PDF de demostración y acceso móvil. No valida PDF privado ni persistencia entre navegadores distintos. Las pruebas crean registros sintéticos persistentes. Compilación, TypeScript y cinco pruebas financieras unitarias pasaron.

## Respaldo del 24 de noviembre de 2026

Pasaron `npm run build`, `npx tsc --noEmit` y cinco pruebas de `tests/financial.test.mjs` y `tests/ledger.test.mjs`. También pasaron `tests/supabase-isolation.mjs` y `tests/supabase-financial.mjs` contra finanza-dev con usuarios y registros sintéticos. Estas pruebas generan registros de prueba persistentes. Un primer intento sin acceso de red no pudo autenticar; el reintento con acceso a red sí pasó.

Quedan pendientes las verificaciones indicadas en el backlog, en particular Storage privado, navegadores distintos y PDF privado. Las entradas siguientes son históricas y no sustituyen este estado.

Ejecutar `node --test tests/financial.test.mjs`, `npx tsc --noEmit` y `npm run build`. Las pruebas unitarias existentes cubren suma cronológica, importes inválidos y reglas básicas de traslado. No prueban persistencia transaccional, autorización, RLS ni acceso cruzado. No se dispone de cuentas ni entorno Supabase de pruebas configurado; esas verificaciones están bloqueadas. Registrar resultados y entorno de cada ejecución, sin utilizar datos reales.

Para incluir los contratos nuevos ejecutar `node --test tests/*.test.mjs`. El 24 de noviembre de 2026 pasaron cinco pruebas unitarias, incluidas separación de capital/intereses y cálculo de reservas. No son pruebas de base de datos, concurrencia ni seguridad.

PostgreSQL 17 temporal sin red: 001, 002 y 003 aplicaron; pruebas sintéticas `003_integridad.sql` y `004_seguridad.sql` pasaron. Dos solicitudes concurrentes con idéntica clave devolvieron el mismo ID y una transferencia equilibrada; dos reversiones con claves diferentes produjeron una aceptación y un rechazo. Esto no prueba la pila Supabase real. `007_supabase_aislamiento.sql` es un ensayo posterior a la aplicación, con usuarios sintéticos y rollback; sustituir los UUID y comprobar cuidadosamente el proyecto antes de ejecutarlo. No ejecutar `000_stub_local.sql` en Supabase.

Revalidación de fechas y permisos: 001–003 y pruebas 003, 004 y 008 pasaron en PostgreSQL 17 aislado. Se repitió una transferencia concurrente y ambas solicitudes devolvieron el mismo ID. La inspección en dicha base mostró RLS en diez tablas, sin EXECUTE para PUBLIC ni anon en las funciones existentes; `postgres` fue el propietario local, pendiente comprobar el propietario efectivo en Supabase. La prueba 007 pasó con stub Auth; la prueba de PostgREST preparada no se ha ejecutado contra Cloud.

Comprobación Cloud anónima: PostgREST respondió `PGRST106: Invalid schema: finanza_core`. Esto impide probar la lectura anónima dentro del esquema y no demuestra por sí solo que RLS funcione ni que el esquema no esté expuesto para usuarios autenticados. Se requiere probar con sesiones válidas y revisar la configuración de Data API si también falla autenticado. Los usuarios de prueba aún no han sido autenticados desde este entorno: `.env.local` no estaba presente en la raíz del repositorio al ejecutar la prueba.

Comprobación posterior con credenciales sintéticas desde `.env`: usuario B autenticó y PostgREST permitió crear un espacio y una cuenta sintéticos y consultar su propia cuenta. Esos registros permanecen en finanza-dev. El usuario A respondió `invalid_credentials`, por lo que no se completó la prueba de aislamiento cruzado. El acceso de B muestra que el esquema responde para ese rol, pero no prueba aislamiento ni revela por sí solo `pgrst.db_schemas` efectivo o el significado de los indicadores del dashboard.

Actualización posterior: con ambos usuarios sintéticos autenticados, `tests/supabase-isolation.mjs` pasó para lectura cruzada, creación en espacio ajeno y escritura directa. `tests/supabase-financial.mjs` pasó para ingresos, gastos, traslado, reintento idempotente, rechazo de clave con distinto contenido, reversión, préstamo, abono de capital/intereses, lectura cruzada de asientos y persistencia tras cerrar e iniciar sesión. Las pruebas crean registros sintéticos persistentes en finanza-dev. No equivalen a prueba de concurrencia en Cloud, persistencia entre dos navegadores, recuperación por correo, PDF ni almacenamiento privado.

Chrome automatizado: `tests/browser-smoke.mjs` pasó para inicio de sesión, creación de cuenta sintética, recarga, persistencia en un segundo contexto independiente del mismo navegador, separación visible de esa cuenta frente al usuario B, descarga con cabecera PDF de la demostración y visualización del acceso a 390 px. No comprueba aún todos los movimientos en la interfaz, otro navegador físico, legibilidad o paginación del PDF, selección de período, ni PDF privado. Se crearon cuentas sintéticas persistentes; el servidor temporal se detuvo tras la prueba. La primera prueba falló por seleccionar un campo de otro formulario; se corrigió el selector de la prueba y se repitió satisfactoriamente.
