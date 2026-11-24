# Backlog priorizado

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
