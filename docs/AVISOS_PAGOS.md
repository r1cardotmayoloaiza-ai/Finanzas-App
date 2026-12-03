# Avisos automáticos de pagos

Implementación preparada para revisión y despliegue. No está activada hasta instalar el SQL, configurar secretos, publicar y probar un dispositivo real.

1. Ejecutar `docs/sql/018_notificaciones.sql` una sola vez en el proyecto Supabase de producción, después de `017_calendario_pagos.sql`.
2. Generar una pareja VAPID con `npx web-push generate-vapid-keys`. Guardar la clave privada fuera del repositorio y no compartirla en el chat.
3. Configurar en Vercel, exclusivamente para producción: `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (por ejemplo `mailto:andrexpublicidad1@gmail.com`), `SUPABASE_SERVICE_ROLE_KEY` (del proyecto de producción; nunca la clave pública), y `CRON_SECRET` (aleatorio y secreto). Conservar las variables existentes de la aplicación. No poner secretos en GitHub.
4. Publicar el cambio y comprobar que Vercel creó la tarea diaria `/api/cron/payment-reminders`. Se programa a las 13:00 UTC (08:00 en Bogotá); la hora efectiva puede variar por límites del plan. Vercel envía `CRON_SECRET` como autorización.
5. En FINANZA, iniciar sesión y activar los avisos desde Mi cuenta; cada persona debe aceptar el permiso del navegador en cada dispositivo. En iPhone y iPad la aplicación web debe estar añadida a la pantalla de inicio. Verificar con un pago y dispositivo de prueba, sin datos financieros reales.

Las notificaciones usan contenido genérico, sin nombre ni importe del pago. Se generan a 5, 2 y 1 día antes, el día del vencimiento y al día siguiente, solo si no está marcado como atendido. En meses cortos se respeta la fecha ajustada del calendario. No registran pagos ni modifican saldos.

Limitaciones: las entregas dependen del navegador, servicio push, conectividad y ejecución de la tarea; la entrega puntual no está garantizada. Si un envío falla, se registra el estado y no hay garantía de reintento automático en el mismo día con la programación diaria. Una caída entre el envío y el registro de su resultado puede causar un duplicado. El proceso actual recorre los pagos y dispositivos, y no se ha validado a gran escala ni frente a la duración máxima del plan. Las suscripciones se mantienen hasta desactivarlas desde Mi cuenta o que el servicio push indique que caducaron; cerrar sesión no las elimina automáticamente. Antes de usar datos reales se requiere probar entrega, permisos, límites y recuperación en producción con cuentas de prueba.
