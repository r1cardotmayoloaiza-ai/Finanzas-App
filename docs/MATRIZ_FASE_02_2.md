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
