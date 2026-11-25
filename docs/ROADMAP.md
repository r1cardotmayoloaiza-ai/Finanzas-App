# Backlog priorizado

## Estado vigente — 24 de noviembre de 2026

Fase 01.1 abierta: existe integración financiera inicial con Supabase de desarrollo y se verificaron aislamiento y operaciones sintéticas; permanecen verificaciones pendientes en `BACKLOG.md`. La futura rama de fase 02 prepara el trabajo de diseño y experiencia, sin dar por cerrada la infraestructura ni autorizar producción. Las notas siguientes son un registro histórico.

- En curso: auditoría y pruebas financieras iniciales. La gráfica usa movimientos registrados y se retiraron comparaciones ficticias. La lectura de datos locales ya no sobrescribe datos dañados y el saldo líquido excluye tarjetas.
- Implementado en la capa de cálculo y probado: validación de traslado interno; todavía no hay formulario, historial ni operación atómica de servidor para traslados.
- Pendiente: actualizar y verificar dependencias; `npm audit` encontró vulnerabilidades en dependencias de jsPDF y Next/PostCSS que requieren evaluar actualizaciones incompatibles.
- Pendiente: proteger el estado existente de sobrescrituras; separar claramente demostración y producto real.
- Pendiente: modelo de operaciones y migraciones revisables, cuentas líquidas y obligaciones, transferencias atómicas y reconciliación.
- Bloqueado por configuración externa: Supabase Auth, sesiones, RLS y almacenamiento privado; verificar en entorno de pruebas antes de habilitar usuarios.
- Pendiente: perfiles y espacios, préstamos, pagos parciales, presupuestos, metas y recordatorios con datos reales.
- Pendiente: pruebas de integración y acceso cruzado; exportaciones completas y piloto.
- Posterior y sujeto a decisiones comerciales: pagos, afiliados, suscripciones, panel de administración y métricas.

La prueba piloto, el cumplimiento legal y la preparación para producción no se consideran completados.

Fase 01.1: rama `fase-01-1-infraestructura`; contratos puros de abono y disponible iniciados. Pendientes: autenticación, cliente de servidor, migraciones revisadas, RLS, almacenamiento privado y pruebas con dos usuarios en un entorno configurado. Sin ellos no se cumplen los criterios de la fase.

Supabase local fue detenido al detectarse puertos publicados en todas las interfaces pese a la red de loopback. Resolver el enlace seguro antes de usarlo. Next 16.4.6 compila y npm informó cero vulnerabilidades; falta regresión en navegador y PDF. No se ha conectado persistencia ni configurado `.env.local`.

Cloud de desarrollo: pruebas reales de aislamiento y libro básico superadas con dos usuarios sintéticos. Se añadió una vista privada inicial que lee espacios, cuentas, asientos y movimientos de Supabase y registra ingresos y gastos mediante RPC; la demostración pública permanece local y señalizada. Pendientes transferencias, préstamos, abonos y reversiones en frontend, gestión de espacios, prueba en navegador, PDF, almacenamiento privado y persistencia entre navegadores. No está listo para piloto ni fase 02.

Actualización: la vista privada incluye formularios iniciales para categorías, contactos, obligaciones, transferencias, préstamos, abonos, ajustes y reversiones mediante RPC. Compilación correcta; falta verificar estos formularios completos en navegador. La prueba en Chrome comprobó acceso, recarga, dos contextos del mismo navegador y separación visible; no equivale a prueba de navegadores diferentes. La descarga PDF comprobada pertenece solo a la demostración. `docs/sql/006_storage_privado_dev.sql` prepara un bucket privado y políticas, pero no se ha aplicado ni probado; validación real de contenido y análisis antimalware permanecen pendientes.

Prueba de red: Docker responde correctamente al enlace explícito de localhost; la misma garantía no se ha verificado para Supabase CLI. Evaluar una configuración Compose mantenible con puertos explícitos o usar proyecto remoto aislado para desarrollo. Ninguna de estas opciones se considera aún implementada o probada.

Se eligió Supabase Cloud `finanza-dev` para desarrollo; no continuar con Docker. Se prepararon formularios de registro/acceso y una ruta de prueba que verifica claims en servidor y falla cerrada. Sin proyecto ni credenciales no hay pruebas reales; el dashboard sigue siendo una demo pública. Pendientes proxy para renovación, recuperación, perfil, migraciones, RLS, libro transaccional y pruebas de aislamiento.

Bloque SQL 01.1 B: candidatos 001/002 y prueba sintética aislada preparados. Falta revisión de seguridad, prueba concurrente y pruebas reales de Supabase antes de aplicar a finanza-dev. No se modificó ninguna base remota.
