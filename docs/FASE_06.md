# Fase 06: avances y límites

Base: `362d4b6`, respaldo Git `respaldo-fase-05-362d4b6`, rama `fase-06-deudas-prestamos-abonos`. No usar datos reales ni producción.

## Preparado, no aplicado

`sql/010_obligaciones_existentes_candidata.sql` depende de 001–003 y añade un asiento inicial de capital declarado sin asiento en caja. Utiliza `opening` con un payload distintivo; se conserva el libro y la reversión ya existente. `obligation_openings` conserva el capital original y el saldo declarado; su diferencia es información histórica declarada, no pagos registrados. La función interna verifica usuario, espacio, contacto, fecha e idempotencia y mantiene el esquema interno fuera de Data API; el wrapper es invoker y la tabla solo concede SELECT con RLS. El formulario privado se oculta si la tabla no está disponible.

No ejecutar 010 de nuevo si ya existe alguno de sus objetos; se requiere una revisión final de seguridad y pruebas de concurrencia real, PostgREST y dos usuarios en finanza-dev antes de habilitarlo. No se ha aplicado ni probado en Supabase Cloud. La reversión y el abono se probaron en PostgreSQL embebido con `auth.uid()` simulado; no sustituyen pruebas Supabase. Los pagos solo de intereses, intereses recibidos, cuotas, cargos y administración integral de tarjetas no están soportados por esta migración.

## Cálculos independientes

`lib/debt-calculations.mjs` contiene estimaciones puras, no integradas a la interfaz ni al libro: tasa mensual a partir de efectiva anual `(1+EA)^(1/12)-1`; nominal anual capitalizable m veces al año `(1+j/m)^(m/12)-1`; cuota fija `P*i/(1-(1+i)^(-n))`, o `P/n` si la tasa es cero; capital constante `P/n`. Cada cuota se redondea a pesos y la última ajusta el capital restante. Progreso: `(original-pendiente)/original`; no añadir intereses a capital pagado. Un calendario estimado no representa movimientos reales, no contempla seguros, mora, tasas variables ni condiciones contractuales desconocidas.

## Pruebas

`node tests/phase06-opening-sql.mjs`: creación histórica sin caja, reintentos, límites, pago parcial, reversión, auditoría, RLS y acceso anónimo en PostgreSQL embebido con auth simulado. `node --test tests/phase06-calculations.test.mjs`: tasas, planes y progreso. Las pruebas Cloud, navegador privado, entre dispositivos y concurrencia siguen pendientes. Persisten los pendientes de fases anteriores y el bloqueo de despliegue de Vercel por la atribución del commit.

`node --env-file=.env tests/phase06-gated-browser.mjs`: Chrome inició y cerró sesión con usuario sintético y verificó que el formulario permanece deshabilitado cuando 010 no existe en finanza-dev. No es una prueba del formulario activo.
