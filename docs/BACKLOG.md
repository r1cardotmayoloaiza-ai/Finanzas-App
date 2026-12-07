> Fase 06.1: vista compartida de obligaciones, historial de capital y simulación proyectada disponibles en demo y lectura privada. La ficha está preparada para leer el original declarado de 010; 011 incluye una primera corrección de cronología probada de forma aislada. Faltan aplicar y verificar 010/011 en Cloud, pruebas de concurrencia real, cuotas, tarjetas y completar integración de formularios, fechas y dashboard. Ver FASE_06.md.

> Fase 06 en curso: preparada 010 para saldos históricos sin caja y formulario condicionado a su disponibilidad; no aplicada ni verificada en Cloud. Cálculos puros de tasas, amortización y progreso con pruebas aisladas; no son planes reales. Pendientes pago solo de intereses, intereses recibidos, cargos, cuotas reales, tarjetas, dashboard y calendario integrados, seguridad Cloud, navegador y Preview. Ver FASE_06.md.

> Estado actualizado de Fase 05: las migraciones 007, 008 y 009 ya están aplicadas en finanza-dev. Las pruebas Cloud de 009 verificaron RLS, aislamiento, concurrencia, idempotencia y conciliación; Chrome y Edge verificaron el flujo privado con usuarios sintéticos contra la aplicación local. Falta verificar el Preview y completar las capacidades no soportadas indicadas en `FASE_05_CIERRE.md`. Las anotaciones históricas inferiores reflejan el estado cuando se escribieron. No volver a ejecutar estas migraciones ni declarar cerrada la fase.

# Backlog por prioridad

## Perfiles en finanza-dev — estado actual

La migración 007 fue aplicada y `tests/phase03-supabase.mjs` verificó persistencia, texto con acentos y aislamiento de lectura y actualización con dos usuarios sintéticos. No repetir 007. Quedan pendientes la validación completa del onboarding en navegador y entre dispositivos, y la migración 009 para asociaciones de movimientos.

## Cierre funcional 05 — en curso

Se prepararon la asociación de movimientos a categoría y contacto mediante 009, filtros combinados con paginación y una ficha con obligaciones y abonos. La interfaz mantiene deshabilitados los campos y filtros dependientes de 009 si esta no está disponible. En PostgreSQL embebido, `tests/phase05-detail-sql.mjs` pasó pruebas sintéticas de relaciones, filtros, permisos, idempotencia y aislamiento con `auth.uid()` simulado. La consulta administrativa de solo lectura confirmó que 007 y 009 no están aplicadas y que la función del libro y 008 existen. Falta revisar y validar 009 y ejecutar las pruebas Cloud. `tests/phase05-contact-browser.mjs` comprobó creación de contacto y obligación y persistencia tras recarga con datos sintéticos. Ver `FASE_05_CIERRE.md`.

El Preview anterior abrió la demostración; la prueba automatizada de acceso privado se detuvo antes del formulario de FINANZA. Falta verificar autenticación, dos usuarios, persistencia y aislamiento desde Preview. No afirmar que el cierre está completo.

## Fase 05 — en curso

Punto de restauración local `respaldo-antes-fase-05-20261126`, commit `2935410`. Rama de trabajo `fase-05-movimientos-contactos`. Se añadió historial privado paginado y filtros de fecha, tipo y concepto; detalle de asientos; tipos de cuentas admitidos; fecha en operaciones; y vínculo opcional de contacto al crear una obligación mediante la función existente. Pruebas en finanza-dev con datos sintéticos confirmaron aislamiento de contactos entre usuarios y espacios y operaciones básicas desde navegador, incluyendo creación de cuentas bancarias y billeteras. El historial se probó con búsqueda, detalle y tamaño móvil. El saldo de tarjetas no se considera liquidez.

Pendientes: filtros por cuenta, importe, contacto y categoría; ficha completa de contacto y asociación estructurada de ingresos y gastos; roles, edición y archivo de contactos/categorías/cuentas; subcategorías; historial y vencimientos de obligaciones; recuperación de formularios y detalles de reversión; todos los casos de aceptación, persistencia entre navegadores y los pendientes de fases previas. No se ha realizado ninguna migración nueva. No declarar cerrada la Fase 05 ni activar la Fase 06.

Se preparó `009_detalle_movimientos_candidata.sql` para asociar categorías, contactos y datos adicionales a ingresos y gastos mediante un RPC atómico. `tests/phase05-detail-sql.mjs` comprobó idempotencia, referencias, aislamiento y permisos en PostgreSQL embebido con autenticación simulada. No está aplicada en finanza-dev: requiere revisión, pruebas de concurrencia con conexiones independientes y validación real antes de utilizarla desde la interfaz.

## Fase 04 — estado verificado 26 de noviembre de 2026

La migración 008 está aplicada en finanza-dev. La prueba Cloud con usuarios sintéticos verificó aislamiento RLS, denegación de escritura directa y acceso anónimo, confirmación cruzada denegada, confirmaciones simultáneas idempotentes y un único asiento. Los datos sintéticos de la prueba permanecen en el proyecto de desarrollo. El acceso privado, lectura de ingresos esperados y recarga del resumen se comprobaron en navegador local; la creación y confirmación desde el formulario y la persistencia entre dispositivos siguen pendientes de comprobar.

Permanecen pendientes la persistencia e integración de reservas, compromisos con vencimiento, planificación y metas comerciales, el cálculo de disponible real y sus pruebas integrales. También faltan pruebas adicionales de concurrencia y recuperación de errores, y los pendientes de las fases anteriores. No iniciar Fase 05 ni usar datos financieros reales hasta completar los controles correspondientes.

## Fase 02 — avance visual

La vista privada cuenta con nueva navegación, registro rápido, preferencias de tema y tamaño, ocultación visual de importes y adaptación móvil. La demostración pública recibió un ajuste visual y continúa identificada como demostración. Este trabajo no cierra la fase 01.1 ni habilita el uso con datos financieros reales.

Pendientes de diseño y experiencia: completar la centralización de estilos y localización en todas las pantallas; aplicar y comprobar tema y modo sencillo en la demostración y acceso; completar y validar accesibilidad WCAG 2.2 AA; ampliar las pruebas de navegación, formularios, diferentes navegadores y tamaños; preparar componentes reutilizables para módulos futuros. El calendario privado y el cálculo de disponible descontando reservas siguen pendientes. El saldo mostrado es líquido y no descuenta reservas ni compromisos. Mantener las funcionalidades futuras sin simular su disponibilidad.

## Estado vigente del respaldo — 24 de noviembre de 2026

La fase 01.1 continúa abierta. Las pruebas sintéticas de autenticación, aislamiento, escritura directa, operaciones financieras y persistencia tras reiniciar sesión pasaron en finanza-dev. La interfaz privada incorpora operaciones centrales, pero aún necesita verificación completa de sus flujos.

Pendientes: aplicar y probar por separado la propuesta de almacenamiento privado; verificar recuperación de contraseña y sesiones de extremo a extremo; persistencia entre navegadores distintos; PDF privado y revisión visual del PDF; pruebas de regresión de todos los formularios, concurrencia en Cloud y controles de seguridad restantes. Los elementos avanzados del documento maestro permanecen en el backlog. No habilitar casos no implementados ni considerar el proyecto listo para producción.

Las entradas siguientes conservan el historial y pueden describir estados anteriores.

| Prioridad / fase | Trabajo | Dificultad y dependencias | Impacto usuario / negocio | Riesgo técnico / financiero | Estado y aceptación |
|---|---|---|---|---|---|
| P0 piloto | Autenticación y espacios aislados | Alta; Supabase y roles | Alto / alto | Crítico / alto | Pendiente; pruebas de acceso cruzado superadas |
| P0 piloto | Libro y movimientos reconciliables | Alta; modelo y migración | Alto / alto | Alto / crítico | Pendiente; operaciones atómicas, idempotentes y probadas |
| P0 piloto | Dependencias y acceso seguro | Media; actualizaciones compatibles | Alto / alto | Alto / alto | En curso; auditoría y build limpios |
| P1 piloto | Cuentas, préstamos, metas, presupuestos y recordatorios | Alta; libro y espacios | Alto / alto | Alto / alto | Parcial; saldos y flujos probados de extremo a extremo |
| P1 piloto | Exportaciones y soporte privado | Media; identidad y almacenamiento | Alto / medio | Alto / medio | Parcial; documentos completos y acceso probado |
| P2 comercial | Suscripciones y afiliados | Alta; acuerdos y pasarela sandbox | Medio / alto | Alto / alto | Pendiente; reconciliación y autorización de cobros |
| P3 crecimiento | IA, voz e integraciones | Alta; privacidad y permisos | Medio / medio | Alto / medio | Pendiente; consentimiento, límites y resultados verificables |

Piloto propuesto: diez personas durante treinta días, únicamente tras superar controles de seguridad e integridad.

SQL central: candidatos 001–003 probados en PostgreSQL genérico aislado; falta revisión de seguridad en Supabase, pruebas de roles reales, gestión compartida de miembros, almacenamiento y pruebas de carga. El alcance actual permite únicamente datos de propietario individual; no conceder acceso a miembros hasta contar con políticas y pruebas explícitas.

Para fases posteriores quedan pagos solo de intereses, intereses cobrados, saldos iniciales de deudas y tarjetas, relaciones estructuradas de categorías/contactos, edición y archivo de catálogos, auditoría ampliada, eliminación/anonimización, finanzas compartidas, membresías, presupuestos, metas y bolsillos. No habilitar esos casos hasta implementar sus reglas y pruebas.

Actualización fase 01.1: las pruebas Cloud de aislamiento y libro básico pasaron; la vista privada de cuentas e ingresos/gastos está implementada pero pendiente de verificación interactiva. Pendiente seguridad y prueba de almacenamiento privado, exportación PDF en navegador, persistencia entre navegadores y conectar las demás operaciones del libro a la interfaz.

Continuación: los formularios centrales adicionales están implementados pero no se han probado todos en navegador. Chrome verificó recarga, segundo contexto y aislamiento visible; sigue pendiente probar navegadores distintos. PDF privado aún no existe. La migración de Storage es una propuesta no aplicada ni verificada contra el servicio.

Actualización de Fase 02 (25 nov 2026): rediseño del acceso y de la demostración en revisión; el disponible, reservas y compromisos de la demostración usan cifras ficticias. La prueba local confirmó inicio de sesión sintético y redirección a la vista privada, y se verificaron formularios, escritorio y móvil. Faltan aprobación visual, configuración y verificación de Preview, recuperación por correo en Preview, modo sencillo y modo oscuro en la demostración, y los pendientes de 01.1 anteriores. No declarar cerradas las fases.

Fase 02.2 en revisión: se implementaron navegación agrupada, pantallas sintéticas, búsqueda y filtros, calculadora simple, modos visuales de demostración y edición local de movimientos. Ver `MATRIZ_FASE_02_2.md` para el detalle y limitaciones. Siguen pendientes las vistas especializadas completas, coherencia transversal de todos los escenarios, operaciones avanzadas y edición de los demás módulos, preferencias persistentes/automáticas y las verificaciones de la Fase 01.1. No declarar terminada la fase ni habilitar producción.

Continuación 02.2: se avanzó en edición local de cuentas, presupuestos, deudas y metas; abonos demostrativos separados en capital/intereses; transferencias, contactos/cartera y bolsillos enlazados; calendario de tres vistas; calculadoras; tema persistente y PDF demo probado. Siguen pendientes la implementación y verificación completas de los demás casos del instructivo, sus pruebas y la configuración segura del Preview. Conserva abiertas las fases 01.1 y 02.
Fase 02.2: academia y perfil de ejemplo interactivos; resumen de presupuestos y accesos rápidos privados adicionales. Continúan abiertos los módulos de persistencia real pendientes, la coherencia integral de todos los escenarios, el almacenamiento privado, el PDF privado, y la configuración y prueba de acceso de Preview.

Continuación 02.2: biblioteca ficticia con búsqueda y vista previa; escenario editable de ventas separado de ingresos; pruebas de navegador para persistencia, módulos y PDF de demostración. Permanecen pendientes acceso de desarrollo en Preview, Storage y PDF privados, conciliación integral y verificación de los formularios privados; no cerrar 01.1 ni 02.

Fase 02.3 (25 nov 2026): navegación demo de ocho módulos, vistas internas, filtros, resúmenes compartidos y accesos desde calendario; pruebas de integración y PDF demo satisfactorias. Pendiente integrar filtros por contacto y tipos de operación sin historial, compromisos editables y relación real con calendario, cobros y metas, conciliación completa, y adoptar la misma navegación en la vista privada conservando sus operaciones Supabase. Continúan pendientes Storage y PDF privados, recuperación y autenticación en Preview. No dar por cerradas 01.1 ni 02.

Fase 02.4 (25 nov 2026): vista privada comparte navegación principal e interna con la demostración, con secciones aún no conectadas identificadas, formularios RPC existentes y refresco cruzado. Dos usuarios sintéticos verificaron inicio, recarga, navegación y salida local; pruebas sintéticas de API y UI validaron ingreso, gasto, transferencia, préstamo, abono, reversión e idempotencia y aislamiento API. Preview recibió variables del proyecto de desarrollo; falta comprobar autenticación, aislamiento y operaciones desde Preview y configurar/verificar callback en Supabase. Dashboard, formularios y gráficos aún no están unificados entre fuentes; compromisos, metas, calendario y demás módulos privados pendientes continúan identificados. PDF privado, Storage y recuperación siguen pendientes de 01.1.

Fase 03 en curso: registro con nombres y confirmación, aviso y reconocimiento de condiciones de prueba; onboarding demo con perfiles, objetivos, ingresos, apariencia y accesos personalizables; persistencia privada preparada mediante candidata 007, probada solo en PostgreSQL embebido. Pendiente aplicar y verificar 007 en finanza-dev, probar aislamiento y persistencia privada entre navegadores, alta y confirmación de correo, vincular preferencias a cuentas y espacios con soporte seguro, aprobar documentos legales definitivos y verificar Preview. Se conservan abiertos los pendientes de fases 01.1 y 02.

Revisión de perfiles: la bienvenida está diseñada para aparecer después del registro, al acceder por primera vez al área privada. Una vez completada permite cambiar directamente de sección; los cambios guardados priorizan accesos recomendados y no alteran movimientos ni autorizaciones. Si falla la lectura privada se muestra un aviso en el inicio. Pendiente aplicar y validar 007 en desarrollo y verificar el flujo real de registro, selección, personalización y persistencia entre dispositivos; la demo solo guarda en el navegador. La personalización integral de indicadores y navegación sigue pendiente. Compilación, TypeScript y ocho pruebas financieras superadas; la prueba automatizada de navegador quedó bloqueada por acceso de red local del entorno de ejecución.

Fase 03.1 en curso: selector demo de ocho perfiles, indicadores destacados derivados de datos ficticios, prioridades, acciones, categorías y orden de secciones; perfiles complementarios combinan opciones. Prueba visual en navegador local de las ocho opciones; 11 pruebas unitarias/financieras y prueba SQL embebida con auth simulado aprobadas. Aún faltan personalización integral del dashboard y formularios privados, objetivos e informes, capturas comparativas, validación móvil, aplicación segura de 007 y pruebas reales entre usuarios y dispositivos, además de publicación Preview. No declarar terminada la fase.

Continuación 03.1: el área privada utiliza la configuración compartida por perfil y perfiles complementarios para ordenar navegación y accesos, mostrar orientación y sugerencias sin crear datos, y cambiar textos del formulario. El saldo e indicadores disponibles se derivan de registros autorizados; el resto se identifica como pendiente. Personalización manual de accesos y objetivos usa los campos de 007, pero aún requiere aplicación y validación real; la selección individual y ordenación de indicadores privados no está implementada. `tests/phase031-browser.mjs` valida ocho perfiles de demostración, preservación de movimientos, persistencia local, navegación y móvil en la versión compilada, con capturas en `docs/capturas-fase-03-1`. La prueba no valida persistencia ni aislamiento privados. Compilación, TypeScript y 11 pruebas financieras/de perfiles aprobadas. No cerrar la fase hasta validar 007 y completar la personalización manual restante.

Perfil pensionado en demostración: seleccionar el perfil desde Mi perfil guarda inmediatamente la elección; Organización financiera prioriza presupuestos y compromisos y agrupa cobros y pagos en Más opciones, sin borrar datos ni activar forzosamente el modo sencillo. Navegación, opciones secundarias y móvil verificadas en navegador. El área privada conserva pendiente la aplicación y validación de 007.

Fase 04 en curso: motor puro de disponible, cobertura de reservas, proyección y métricas de ventas; simulación no persistente y pruebas sintéticas. Pendientes: modelo privado y migraciones validadas, conexión con libro y vencimientos, fuentes de ingresos, registro y conciliación de ventas, metas configurables, persistencia/aislamiento, y pruebas reales. Los pendientes de 01.1, 02 y 03.1 siguen abiertos. Ver `FASE_04_PLANIFICACION.md`.

Continuación Fase 04: simulador integrado en la tarjeta principal, saldos privados de obligaciones derivados de asientos, candidata incremental 008 y cliente preparado para crear/confirmar ingresos esperados. La candidata pasó pruebas en PostgreSQL embebido con autenticación simulada y no está aplicada ni verificada en Supabase Cloud. Siguen faltando reservas y compromisos privados con fechas, metas y ventas persistentes, recurrencia, validación de permisos y concurrencia reales, integración de perfiles 007 y verificación entre sesiones/dispositivos. No llamar disponible real al saldo líquido mientras falten reservas y compromisos.
