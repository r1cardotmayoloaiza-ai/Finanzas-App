# Diagnóstico inicial — FINANZA

Punto de restauración del código: commit `b32d38c` (rama main, anterior a esta fase). No se han ejecutado migraciones ni modificado datos remotos.

## Estado ejecutivo y arquitectura

El repositorio contiene una aplicación Next.js 15, React 19 y TypeScript con CSS propio, Recharts y jsPDF. La pantalla principal concentra navegación, estado, cálculos y formularios en `app/page.tsx`. El estado se guarda en `localStorage` del navegador; no existe backend funcional de aplicación. El cliente Supabase y el esquema SQL existen, pero no están conectados a la interfaz. No hay autenticación, sesiones ni aislamiento real por usuario. No es apta para usar con información financiera real ni para el piloto comercial.

## Inventario

- Parcial: navegación, cuentas, registro y borrado de ingresos/gastos, presupuestos, deudas y metas; persisten únicamente en el navegador y carecen de muchas operaciones de edición y conciliación.
- Parcial: filtros de período, PDF y CSV; la exportación y los cálculos requieren reconciliación y pruebas adicionales. PDF es un resumen limitado, no el informe integral especificado.
- Requiere corrección: balances mutables separados de movimientos, datos de ejemplo mezclados con uso normal, controles decorativos, comparaciones estáticas, notificaciones de ejemplo y asistente con respuestas genéricas. Las fechas y flechas del selector requieren pruebas exhaustivas.
- Pendiente: autenticación y recuperación, espacios y permisos, transferencias, préstamos/abonos, cartera, bolsillos, soporte privado, recurrencias reales, suscripciones, afiliados, piloto y pruebas de aislamiento.
- Configuración externa: proyecto Supabase, OAuth, correo, almacenamiento privado y posterior pasarela de pagos. La existencia de variables y SQL no significa integración operativa.
- Seguridad por validar: RLS existente comprueba `user_id`, pero las referencias de movimientos a cuentas y categorías no garantizan que pertenezcan al mismo usuario. Las políticas no se han probado contra una instancia; no aplicar el esquema a producción sin revisión.

## Riesgos financieros y de seguridad

Los saldos se modifican en el cliente y no derivan de un libro reconciliable; falta atomicidad, idempotencia, validación de servidor e historial. Las tarjetas se suman al saldo como si fueran cuentas líquidas. Los montos usan números JavaScript sin política monetaria completa. Los datos locales no están protegidos por cuenta. El guardado inicial puede sobrescribir temporalmente datos existentes. No existen respaldo, restauración ni controles de acceso verificados.

## Base de datos y migración

Antes de implementar espacios, diseñar membresías, cuentas y registros relacionados con claves y restricciones que aseguren pertenencia al mismo espacio. Usar operaciones transaccionales e idempotentes en servidor y tipos monetarios enteros o decimales. Crear migraciones versionadas y ensayar restauración y acceso cruzado en un entorno aislado. El esquema actual es un borrador, no una migración validada; no modificar datos existentes sin inventario y copia comprobada.

## Decisiones comerciales y legales pendientes

Confirmar condiciones de planes, pasarela, programa de afiliados y base distribuible de socios; revisar términos, tratamiento de datos y menores con asesoría jurídica. Ningún cobro o programa comercial se ha activado.

## Criterios de aceptación

1. Fase 0: inventario reproducible, punto de restauración, reglas y pruebas financieras, plan de migración y riesgos registrados.
2. Fase 1: identidad real y aislamiento verificado; cuentas y operaciones atómicas reconciliables, pruebas de acceso cruzado y piloto con datos sintéticos antes de usuarios reales.
3. Fase 2: pruebas de pagos y webhooks en sandbox, políticas y condiciones aprobadas antes de activar cobros.
4. Fases posteriores: proyecciones con supuestos explícitos, integraciones autorizadas y métricas verificables.
