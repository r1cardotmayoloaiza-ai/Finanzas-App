# Fase 06: avances y límites

## Continuación: revisión de 010 y 011

En `nrxzcgdmvyrzhijcygdk`, la comprobación de solo lectura confirmó las dependencias básicas y la ausencia del esquema interno 06 y los objetos 010. La consulta complementaria confirmó RLS en las cuatro tablas básicas revisadas, sin escritura directa para `authenticated` ni acceso de `anon` a dichas tablas. El libro es `SECURITY DEFINER`, de `postgres`, con `search_path` explícito; `anon` no lo ejecuta y `authenticated` sí. Esto no prueba por sí solo las demás políticas.

La candidata 011 incorpora controles para impedir reversiones que dejen intereses activos sin obligación y operaciones retroactivas inconsistentes. Las pruebas de PostgreSQL embebido incluyen fechas, reversiones, aislamiento simulado y ausencia de cambios tras errores. **No equivalen a validación de Supabase Cloud ni de concurrencia con conexiones independientes.** 010 y 011 no se han aplicado.

El procedimiento `sql/010_contencion_no_destructiva.sql` deshabilita la escritura de 010 sin borrar registros si se detecta un problema; no sustituye una copia de seguridad. La transacción de 010 revierte errores antes de `COMMIT`, pero no recupera cambios ajenos. Tras aplicar 010 y verificar sus permisos, ejecutar `node --env-file=.env --env-file=.env.local tests/phase06-opening-cloud.mjs` con las variables locales existentes: crea registros sintéticos persistentes en finanza-dev y comprueba reintentos simultáneos, caja, abonos, reversión y aislamiento. No aplicar 011 hasta completar su revisión y pruebas reales.

La ficha privada está preparada para leer el valor original de `obligation_openings` cuando exista. El importe previo declarado no se interpreta como historial comprobado de pagos. Si 010 aún no existe, la ficha sigue funcionando sin ese dato; otros errores de lectura no se ocultan.

Base: `362d4b6`, respaldo Git `respaldo-fase-05-362d4b6`, rama `fase-06-deudas-prestamos-abonos`. No usar datos reales ni producción.

## Preparado, no aplicado

`sql/010_obligaciones_existentes_candidata.sql` depende de 001–003 y añade un asiento inicial de capital declarado sin asiento en caja. Utiliza `opening` con un payload distintivo; se conserva el libro y la reversión ya existente. `obligation_openings` conserva el capital original y el saldo declarado; su diferencia es información histórica declarada, no pagos registrados. La función interna verifica usuario, espacio, contacto, fecha e idempotencia y mantiene el esquema interno fuera de Data API; el wrapper es invoker y la tabla solo concede SELECT con RLS. El formulario privado se oculta si la tabla no está disponible.

No ejecutar 010 de nuevo si ya existe alguno de sus objetos; se requiere una revisión final de seguridad y pruebas de concurrencia real, PostgREST y dos usuarios en finanza-dev antes de habilitarlo. No se ha aplicado ni probado en Supabase Cloud. La reversión y el abono se probaron en PostgreSQL embebido con `auth.uid()` simulado; no sustituyen pruebas Supabase. Los pagos solo de intereses, intereses recibidos, cuotas, cargos y administración integral de tarjetas no están soportados por esta migración.

## Cálculos independientes

`lib/debt-calculations.mjs` contiene estimaciones puras, no integradas a la interfaz ni al libro: tasa mensual a partir de efectiva anual `(1+EA)^(1/12)-1`; nominal anual capitalizable m veces al año `(1+j/m)^(m/12)-1`; cuota fija `P*i/(1-(1+i)^(-n))`, o `P/n` si la tasa es cero; capital constante `P/n`. Cada cuota se redondea a pesos y la última ajusta el capital restante. Progreso: `(original-pendiente)/original`; no añadir intereses a capital pagado. Un calendario estimado no representa movimientos reales, no contempla seguros, mora, tasas variables ni condiciones contractuales desconocidas.

## Pruebas

`node tests/phase06-opening-sql.mjs`: creación histórica sin caja, reintentos, límites, pago parcial, reversión, auditoría, RLS y acceso anónimo en PostgreSQL embebido con auth simulado. `node --test tests/phase06-calculations.test.mjs`: tasas, planes y progreso. Las pruebas Cloud, navegador privado, entre dispositivos y concurrencia siguen pendientes. Persisten los pendientes de fases anteriores y el bloqueo de despliegue de Vercel por la atribución del commit.

`node --env-file=.env tests/phase06-gated-browser.mjs`: Chrome inició y cerró sesión con usuario sintético y verificó que el formulario permanece deshabilitado cuando 010 no existe en finanza-dev. No es una prueba del formulario activo.

## Continuación: intereses y preflight

`sql/011_intereses_obligaciones_candidata.sql` depende de 010. Prepara operaciones de intereses pagados o recibidos separadas del capital, mediante el libro existente y una relación protegida por RLS. La interfaz ofrece estas opciones únicamente cuando la tabla está disponible. Validada en PostgreSQL embebido: pago y recepción, reintentos, reversión, capital inalterado y aislamiento. **No aplicada ni validada en Supabase Cloud; no ejecutar 011 aún**: queda revisar la coherencia cronológica entre la reversión de una obligación y los intereses asociados, además de concurrencia y pruebas reales.

Para revisar 010 en finanza-dev: en el proyecto `nrxzcgdmvyrzhijcygdk`, SQL Editor, ejecutar primero solo `sql/010_preflight_solo_lectura.sql`. Se requieren `esquema_core`, `obligaciones`, `operaciones`, `asientos_obligacion`, `auditoria` y `libro` en true; los tres indicadores terminados en `ya_existe` y `esquema_ya_existe` deben ser false. Si hay otro resultado, detenerse y revisarlo. Después, el archivo `sql/010_obligaciones_existentes_candidata.sql` contiene la migración transaccional íntegra; ejecutar una sola vez y mantener `finanza_internal06` fuera de Exposed schemas. No aplicar a producción. Tras aplicarlo faltan pruebas reales de concurrencia, RLS, reversiones y funcionamiento privado antes de considerarlo completo.

La función pura `extraPaymentScenario` compara una cuota fija con un abono adicional mensual a capital; es una estimación sin cambios en la base, sin cargos, penalidades ni cambios futuros de tasa. Todavía no tiene pantalla ni simulación de reducción de cuota.

## Fase 06.1: vista compartida

La vista compartida `app/obligations-view.tsx` muestra resumen, selección, detalle e historial de capital y una simulación editable de cuota fija con tabla proyectada. La demostración usa las deudas de ejemplo y conserva el formulario de abono local; la vista privada lee obligaciones, asientos, operaciones y contactos con las políticas existentes. El capital original y vencimiento privados no se infieren si no están disponibles. Las fechas de cuotas proyectadas, tarjetas, intereses históricos y registros de 010/011 siguen pendientes de integración y pruebas reales.

`tests/phase061-browser.mjs`: navegación de demostración, ficha, simulación, tabla y desbordamiento a 1440 y 390 píxeles; capturas en `docs/capturas-fase-06-1`. `tests/phase061-private.mjs`: inicio y cierre de sesión y carga de vista privada con usuario sintético de finanza-dev. No prueba escritura financiera ni todas las funcionalidades solicitadas.

Preflight SQL de solo lectura ejecutado en `nrxzcgdmvyrzhijcygdk`: esquema core, obligaciones, operaciones, asientos y auditoría presentes; esquema interno 06, tabla de apertura y función 010 ausentes. No se aplicó migración alguna. La verificación del último indicador quedó fuera del área visible de resultados y requiere comprobarse antes de aplicar.
