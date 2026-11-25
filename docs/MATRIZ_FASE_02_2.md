# Matriz de módulos — Fase 02.2

Estado al 25 de noviembre de 2026. Las pantallas de `/` son exclusivamente demostraciones: sus datos se guardan en el navegador o son escenarios fijos explícitamente rotulados; no modifican Supabase. La vista `/private` conserva sus operaciones y permisos previos. Este documento no certifica que el producto esté listo para producción.

| Módulo | Diseño y demostración | Función real / pendiente | Prueba |
|---|---|---|---|
| Inicio | Resumen de líquido, disponible de ejemplo, ingresos/gastos, evolución, pagos, cobros, deuda y meta | Reservas y compromisos son fijos de ejemplo; no aplicar a cuentas privadas | Navegación y captura escritorio/móvil |
| Movimientos | Listado, registro, edición y eliminación de ejemplo | Solo navegador; reconciliación del ejemplo pendiente | Edición/restauración de descripción |
| Cuentas | Listado y creación de ejemplo | Solo navegador; sin edición de cuentas | Navegación |
| Ingresos y gastos | Listados y totales derivados de movimientos del período | Solo navegador; sin estadísticas históricas adicionales | Navegación |
| Transferencias | Escenario y detalle de ejemplo | No registra transferencias en demo; vista privada conserva la función anterior | Navegación |
| Clientes y proveedores | Fichas sintéticas, búsqueda y filtros | Gestión y persistencia pendientes | Navegación |
| Presupuestos | Tarjetas y creación de ejemplo | Solo navegador; historial y edición pendientes | Navegación |
| Deudas y préstamos | Listado y creación básica de ejemplo | Abonos y desglose pendiente en demo; vista privada conserva operaciones anteriores | Navegación |
| Cuentas por cobrar y pagar | Saldos y fichas sintéticas, filtros y detalles | Gestión, vencimientos y abonos reales pendientes | Navegación |
| Calendario y recordatorios | Listado de eventos y recordatorios de ejemplo | Vistas semanal/mensual y recordatorios reales pendientes | Navegación |
| Sueños y metas | Objetivos de ejemplo con progreso y creación básica | Imágenes, edición y seguimiento real pendientes | Navegación |
| Bolsillos | Reservas ficticias, búsqueda y detalle | Operaciones y persistencia pendientes | Navegación y captura |
| Metas de ventas | Avance diario/semanal/mensual de ejemplo | Cálculo desde ventas reales pendiente | Navegación |
| Patrimonio y futuro | Escenarios e indicadores de ejemplo | Activos y proyecciones verificadas pendientes | Navegación |
| Calculadoras | Ahorro sin intereses con entradas editables | Otras calculadoras pendientes; no garantiza resultados | Navegación y fórmula aritmética |
| Archivo de documentos | Biblioteca de ejemplo filtrable | Carga privada deshabilitada y pendiente de verificación de seguridad | Navegación |
| Informes | Exportación de ejemplo existente | PDF privado e informes avanzados pendientes | Navegación; no se verificó PDF en esta ejecución |
| Academia y asistente | Listados y asistente de demostración existente | Contenido, progreso, IA y voz pendientes | Navegación |
| Perfil, suscripción y referidos | Pantallas de ejemplo y condiciones comerciales no definidas | Sin cobros, enlace ni programa activo | Navegación |
| Solicitar mejoras y ayuda | Experiencias de ejemplo | Envío y canal de soporte no configurados | Navegación |
| Configuración | Claro/oscuro, modo sencillo y restaurar datos demo | Preferencias de idioma/moneda y modo automático pendientes; preferencias visuales no persistentes | Alternancia de tema y modo sencillo |
| Acceso y vista privada | Se conserva la pantalla existente y la integración de desarrollo | Preview carece de variables de Supabase; recuperación, PDF, Storage, seguridad y otros pendientes de 01.1 permanecen abiertos | No se repitió autenticación privada remota en esta ejecución |

La prueba `tests/phase02-modules.mjs` recorre 29 apartados y verifica la edición de un movimiento de ejemplo, los modos visuales, registro rápido y navegación móvil. Las pruebas financieras `financial.test.mjs` y `ledger.test.mjs` verifican cinco casos independientes. La Fase 02.2 requiere revisión visual del usuario y aún no cumple todos los criterios de aceptación solicitados.

## Continuación de implementación — 25 de noviembre de 2026

Se añadieron vistas mensual, semanal y de lista para el calendario; edición local de cuentas, presupuestos, metas y deudas; transferencias locales entre cuentas; abonos de deuda de ejemplo con capital e intereses separados; bolsillos editables vinculados al disponible de ejemplo; contactos editables compartidos con cuentas por cobrar/pagar; patrimonio de ejemplo derivado de saldos, obligaciones, cartera y vehículo ficticio; calculadoras con siete fórmulas comprobadas; preferencias visuales persistentes (claro, oscuro, sistema, sencillo y ocultar valores), asistente local sin IA y descarga PDF demo comprobada en navegador. La ocultación de valores es visual y no protege el almacenamiento del dispositivo.

Los datos de clientes y proveedores son fichas y saldos manuales de demostración; no representan un libro de operaciones. Los compromisos usan una cuota ficticia estimada por deuda, no un calendario real de pagos. La demostración no tiene conciliación transaccional completa. Los perfiles, academia, documentos, referidos, planes, pagos, IA y otros módulos avanzados continúan como propuestas de interfaz. No se habilitó Storage, cobro ni acceso privado nuevo. El PDF privado y la configuración de Supabase en Preview siguen pendientes. La Fase 02.2 no se da por terminada.

Pruebas adicionales: `tests/phase02-followup.mjs` (edición, contactos compartidos, transferencias, abono, bolsillos, calendario, calculadora y preferencias); `tests/phase02-pdf.mjs` (descarga y cabecera PDF); `tests/financial-simulation.test.mjs` (tres casos matemáticos); inicio de sesión sintético local y redirección privada. No sustituyen una prueba integral de seguridad ni de todos los módulos.

Continuación: perfiles de ejemplo seleccionables y persistentes; academia con guías y progreso local; presupuestos con resumen del período y validación de categorías duplicadas; gráfico de ventas ficticias; accesos rápidos privados a préstamos y recuperación conectados a los formularios existentes. La selección privada de préstamo se verificó con usuario sintético sin registrar operaciones. La selección de perfil no aplica reglas de personalización ni permisos.


Continuación verificada: biblioteca de documentos ficticios con búsqueda, filtros y vista previa sin carga; metas de ventas con edición persistente de objetivos y ventas semanales, independientes de ingresos; acceso al perfil desde el avatar y búsqueda dirigida a movimientos. `phase02-followup.mjs` verifica estos flujos, incluidos edición y persistencia de ventas, junto con cuentas, transferencias, abonos, presupuestos, metas, calendario, academia y preferencias. `phase02-modules.mjs` recorrió 29 módulos y navegación móvil; `phase02-pdf.mjs` verificó descarga PDF demo; compilación, TypeScript y ocho pruebas financieras pasaron. El almacenamiento privado, PDF privado, recuperación y configuración/verificación del acceso en Preview continúan pendientes. La demostración no sustituye el libro privado ni una conciliación completa.


## Fase 02.3 — navegación e integración parcial

La demostración tiene ocho opciones principales y navegación interna, filtros por tipo, cuenta, categoría y fecha, transferencias visibles sin computarlas como ingreso o gasto, resúmenes basados en estado compartido y calendario con enlaces al módulo correspondiente. El gasto de prueba actualizó cuenta, historial y presupuesto, y persistió al recargar. Se verificaron módulos internos, móvil, temas, modo sencillo, PDF demo y compilación. La vista privada conserva sus formularios existentes y aún no comparte la nueva navegación. Compromisos de ejemplo proceden de deudas y proveedores existentes, sin programación ni edición propia; aún faltan filtros de contactos e historial completo de préstamos, abonos de capital, ajustes y reversiones; relaciones entre metas y bolsillos, cobros, conciliación integral y calendario ampliado. Las pruebas antiguas de navegación agrupada deben adaptarse al nuevo menú. No se habilitaron Storage privado ni cobros.


## Fase 02.4 — integración privada parcial

Se reutilizan los componentes de navegación principal e interna en la demostración y la vista privada. El área privada mantiene sus formularios y RPC existentes y solo lee Supabase; los módulos no conectados lo indican. La comprobación con dos usuarios sintéticos en localhost cubrió acceso, recarga, navegación, preferencia visual y cierre de sesión. La prueba de interfaz registró datos sintéticos y verificó ingreso, gasto, transferencia, préstamo, abono, reversión y saldo persistido; las pruebas API verificaron idempotencia y aislamiento. Las ocho pruebas financieras, la regresión demo y el PDF demo pasaron. El dashboard, formularios, tarjetas, gráficos y estado siguen teniendo implementaciones separadas; los módulos privados pendientes no deben presentarse como operativos. Preview recibió variables públicas de finanza-dev; la autenticación y redirecciones desde Vercel aún requieren verificación. No cerrar Fase 01.1 ni Fase 02.
