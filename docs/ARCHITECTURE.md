# Arquitectura

Next.js 15, React 19 y TypeScript; una página cliente agrupa navegación, formularios y estado. `localStorage` almacena datos sin identidad ni sincronización. `lib/financial.mjs` centraliza parcialmente cálculos; `lib/config.ts` inicia la configuración de marca y localización. Supabase se inicializa condicionalmente pero no se usa. No existen rutas API propias ni backend de operaciones.

Evolución: separar componentes y servicios, introducir identidad real y espacios con membresías, operaciones transaccionales en servidor y migraciones versionadas; mantener el prototipo separado de producción. Evitar costos de infraestructura prematuros.
