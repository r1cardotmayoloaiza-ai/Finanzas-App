# Mapa de cajeros FINANZA

## Integración activa

- La pantalla usa Google Maps JavaScript API como mapa base y Places API (New) para buscar lugares clasificados por Google como cajeros (`atm`). Los resultados se muestran únicamente sobre el mapa de Google para cumplir las condiciones de Google Maps Platform.
- FINANZA conserva su interfaz: búsqueda por ciudad y banco/red, filtros con isotipos, ubicación opcional, pines seleccionables, tarjetas de resultados y botón para abrir indicaciones en Google Maps.
- La consulta prioriza el banco seleccionado y, cuando corresponde, intenta también la red asociada: Lulo Bank e Itaú / Servibanca; Nequi / Bancolombia; dale! y bancos de Grupo Aval / ATH; otros participantes de Servibanca. Las relaciones sirven como consultas de apoyo y no confirman tarifas o aceptación de cada tarjeta.
- Los lugares y coordenadas se usan en la sesión para dibujar el mapa. FINANZA no los incorpora a su directorio propio ni los almacena. Google puede devolver menos resultados que los existentes en la calle, y la cobertura/nombre del banco depende de la ficha de Google.

## Configuración necesaria en Google Cloud y Vercel

1. Crear o elegir un proyecto de Google Cloud y asociar una cuenta de facturación.
2. Activar **Maps JavaScript API** y **Places API (New)**.
3. Crear una clave de navegador restringida por HTTP referrers al dominio de producción de FINANZA, al dominio de preview que se vaya a utilizar y a `http://localhost:3000/*` para desarrollo. Restringir también la clave a esas dos APIs.
4. Agregar en Vercel la variable `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` con la clave. Configurar Preview y Production (y Development si aplica) y volver a desplegar.
5. Mantener cuotas y alertas de presupuesto en Google Cloud. La facturación debe estar activa para que Google sirva las APIs; superar los niveles incluidos puede generar cargos.

La clave `NEXT_PUBLIC_` queda visible para el navegador. Eso es normal para Maps JavaScript; no se debe usar una clave privada de servidor. Su protección depende de las restricciones de referrer/API y cuotas.

## Prueba manual después de configurar

- Abrir Cajeros, buscar `Salamina, Caldas` y escribir `Itaú`; comprobar si Places devuelve cajeros y ver los puntos en el mapa.
- Probar `Medellín` + `Bancolombia`, `Lulo Bank` y `Servibanca`.
- Tocar un pin y verificar dirección y enlace de indicaciones.
- Probar GPS solo después de pulsar «Usar mi ubicación».

## Datos previos

Los directorios de cajeros recibidos siguen preservados en el repositorio como material histórico/de consulta, pero no se usan para inventar pines. Las direcciones de esas hojas no sustituyen coordenadas verificadas. La tabla de Puntos de Recaudo Banco Contactar contiene corresponsales/recaudadores y no debe mezclarse con cajeros automáticos.
