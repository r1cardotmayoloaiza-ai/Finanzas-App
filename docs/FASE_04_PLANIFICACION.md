# Fase 04: cálculo y simulación

## Estado verificado más reciente — 26 de noviembre de 2026

La migración 008 se aplicó en el proyecto exclusivo de desarrollo `nrxzcgdmvyrzhijcygdk`; SQL Editor informó éxito. La prueba real `tests/phase04-expected-supabase.mjs` autenticó dos usuarios sintéticos y verificó la creación del ingreso sin asientos, aislamiento RLS, denegación de escritura directa y acceso anónimo, denegación de confirmación cruzada, dos confirmaciones simultáneas con la misma clave y rechazo de reutilización de la clave para otro ingreso. Se verificó un único asiento por 12.345 COP sintéticos. Los registros de prueba permanecen en desarrollo.

La prueba de navegador local confirmó acceso privado, lectura de ingresos esperados y recarga del resumen; no probó todavía crear o confirmar desde el formulario ni persistencia entre dispositivos. Reservas, compromisos con vencimiento y metas comerciales siguen sin conexión privada. La prueba Cloud tampoco acredita todos los casos de concurrencia, recuperación tras interrupción del cliente o reversión. Los apartados históricos inferiores describen estados anteriores.

La rama parte del commit `e59e20b` de `fase-03-perfiles-personalizacion`, que conserva el estado anterior como punto de restauración. Las fases anteriores siguen abiertas y no se deben usar datos reales.

## Reglas implementadas en el motor

- Disponible = saldo de cuentas líquidas − reservas activas − (compromisos pendientes hasta la fecha de corte − cobertura asignada a esos compromisos). Incluye obligaciones vencidas sin pagar y excluye las completamente pagadas. Permite déficit. Las asignaciones no pueden exceder la reserva ni el saldo pendiente y se rechazan referencias inexistentes o repetidas.
- El motor recibe los saldos ya calculados por su origen; no lee ni modifica el libro. Los saldos de tarjeta no se incluyen. Debe suministrarse únicamente dinero reservado que ya forme parte del saldo líquido.
- La proyección suma ingresos esperados solo al saldo proyectado y no registra operaciones. La ordenación intradía sigue el orden de entrada y no representa horas efectivas; no es una predicción garantizada.
- Ventas: cobradas y a crédito cuentan para la meta comercial; devoluciones restan y anulaciones no cuentan. El conteo de días usa días de semana elegidos y excluye feriados proporcionados; incluye el día actual si es hábil. Una meta cero no produce porcentaje y una meta pendiente sin días hábiles no produce promedio diario. El motor no registra ni contabiliza ventas en caja.

## Estado

La vista interactiva es una **simulación local**; sus compromisos se introducen manualmente, se asumen dentro del horizonte y no se guardan. No existe aún un modelo privado verificado para reservas, vencimientos, ingresos esperados ni ventas, por lo que no se presenta el cálculo como disponible real de un usuario. El motor de ventas todavía no está conectado a un registro comercial persistente. No se ha aplicado ninguna migración.

Pendiente: diseñar y validar migraciones incrementales con aislamiento por usuario y espacio; fuentes esperadas y su confirmación idempotente; pago y reversión de compromisos; catálogo y registro de ventas, crédito y devoluciones; calendario, días comerciales configurables y metas; conciliación con libro; persistencia e integración y pruebas reales entre usuarios y sesiones. La migración 007 de perfiles continúa pendiente de confirmar. No usar información financiera real.

Validación local: `node --test tests/planning.test.mjs` cubre reservas, cobertura, déficit, vencidos, pagos, ingresos esperados, metas, ventas a crédito/devoluciones y ausencia de días hábiles. `tests/phase04-browser.mjs` verifica el detalle interactivo, la proyección y el ancho móvil con datos sintéticos. Estas pruebas no sustituyen validaciones de Supabase o integridad transaccional de los módulos pendientes.

## Continuación: ingresos esperados

`008_ingresos_esperados_candidata.sql` prepara un ingreso esperado por espacio y propietario, con RLS de lectura, sin escritura directa. Las funciones autorizadas crean el registro y confirman su recepción mediante `post_operation` en la misma transacción. La confirmación es idempotente y el ingreso esperado no crea asientos. Una reversión conserva el vínculo histórico y no permite volver a registrar automáticamente el mismo ingreso; la interfaz lo indica. Esta candidata no implementa recurrencia, edición ni ventas, y sigue sin revisión y pruebas de concurrencia o Supabase reales.

`tests/phase04-expected-sql.mjs` valida la candidata en PostgreSQL embebido, con `auth.uid()` simulado: aislamiento de dos usuarios, permisos, rechazo de escritura directa, creación sin asiento, repetición idempotente y reversión. No acredita el comportamiento de Supabase Auth ni PostgREST.

Para avanzar en desarrollo: en Supabase SQL Editor, verificar primero que el proyecto sea `nrxzcgdmvyrzhijcygdk` y que `finanza_core.expected_incomes` no exista; revisar y ejecutar una sola vez el contenido completo de `008_ingresos_esperados_candidata.sql`. No ejecutar en producción. Después de revisar permisos y exponer únicamente las dos funciones necesarias para el rol autenticado, ejecutar con las variables locales de los dos usuarios de prueba `node --env-file=.env tests/phase04-expected-supabase.mjs` (o usar el archivo local donde estén configuradas las variables). Esta prueba crea y conserva un espacio, una cuenta, un ingreso esperado y una operación sintéticos; no compartir credenciales. Confirmar antes que se trata de cuentas exclusivamente de prueba. La migración 008 depende de 001–003, no de 007; los perfiles privados siguen necesitando 007.

La pantalla privada calcula las cuentas por cobrar y pagar sumando los asientos de obligaciones existentes por espacio. Estas obligaciones no tienen fecha de vencimiento en el esquema central, y el producto aún no tiene reservas verificadas: no se deben tratar como pagos próximos ni descontar del saldo como si fueran compromisos con fecha. La interfaz marca los módulos faltantes; los cálculos de disponible de la demostración siguen siendo simulados.

Validación adicional: `tests/phase04-private-read.mjs` inició sesión con el usuario sintético A en finanza-dev, verificó la lectura del resumen de obligaciones y la recarga sin registrar operaciones. No prueba la aplicación de 008, la integridad de ventas ni persistencia de planificación. El simulador de demostración se abrió y probó en navegador como desplegable de la tarjeta principal; su escenario continúa siendo independiente y no persistente.

Comprobación posterior en finanza-dev: una consulta con las columnas de `expected_incomes` devolvió `PGRST205` y la función `create_expected_income` devolvió `PGRST202`; no están disponibles en la caché de PostgREST. Una consulta HEAD previa devolvió una señal engañosa y no debe emplearse como prueba de existencia. La prueba anterior dejó un espacio y una cuenta sintéticos, sin ingreso ni asiento. La CLI no dispone de acceso administrativo. La candidata 008 mantiene la serialización por espacio antes de comprobar la clave; aún necesita revisión, pruebas de concurrencia con conexiones reales y verificación Cloud. La prueba Cloud incorpora un preflight que falla antes de crear datos si tabla o función no están disponibles.
