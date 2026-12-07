# Mapa de cajeros FINANZA

## Cómo funciona

- La aplicación usa MapLibre con el estilo Fiord de OpenFreeMap para dibujar el mapa propio. No requiere clave de Google ni cuenta de facturación.
- Al abrir Cajeros, el mapa muestra los puntos locales con coordenadas guardadas dentro de la zona visible. La persona también puede buscar cualquier ciudad o municipio de Colombia sin activar el GPS.
- Al buscar una ciudad se consultan el directorio FINANZA y los cajeros que OpenStreetMap publica en esa zona. El banco/red filtra ambos resultados; cuando una dirección del directorio no tiene coordenadas, FINANZA intenta geocodificar hasta 20 coincidencias bajo demanda y guarda el resultado en el navegador para reutilizarlo.
- Los pines abren una ficha con nombre, dirección disponible, entidad/fuente y un enlace de indicaciones. El enlace abre Google Maps; no se llama a Google Places ni a Maps JavaScript API.
- Los bancos que comparten red se pueden buscar por su nombre y por la red relacionada. Una relación de red no garantiza compatibilidad de tarjeta, tarifas ni disponibilidad del cajero.

## Datos incorporados y límites

- `data/atm-directory.json` conserva 5.084 registros de Servibanca, Davivienda y BBVA/Bancamía. La última pasada local con Photon sobre el extracto de OpenStreetMap de Colombia asignó coordenadas a 2.381 registros (130 coincidencias de dirección, 1.706 puntos identificados por nombre y 545 aproximadas). Cada fila conserva la etiqueta geográfica y la procedencia; se muestran todas las coincidencias del directorio con coordenadas para la ciudad seleccionada. No se asigna un centro de ciudad como sustituto de una dirección.
- Los listados recibidos tienen fechas de corte entre 2023 y 2024. No se deben presentar como un inventario vigente garantizado; las fuentes y fechas permanecen asociadas a los resultados.
- `Puntos-de-Recaudo-Banco-Contactar.xlsx` contiene corresponsales/puntos de recaudo, no cajeros automáticos. Se excluye de esta capa para no mostrar un corresponsal como ATM.
- No se inventan coordenadas ni se copian fichas de Google Maps. Si una dirección no se puede ubicar con confianza, sigue apareciendo en el directorio y no recibe un pin falso.

## Servicios gratuitos y disponibilidad

- OpenFreeMap publica estilos vectoriales gratuitos y utilizables comercialmente, pero su servicio público se ofrece sin SLA y puede cambiar o dejar de estar disponible.
- Photon y las instancias públicas de Overpass son servicios compartidos: pueden limitar peticiones, tardar o no tener datos suficientes. El proceso masivo se ejecuta contra un índice Photon local, no contra un geocodificador público compartido. La búsqueda interactiva de ciudad conserva alternativas gratuitas y puede depender de disponibilidad de red.
- Para disponibilidad garantizada, cobertura oficial completa o geocodificar masivamente todo el catálogo se necesitaría una fuente con coordenadas autorizada, infraestructura propia o un proveedor con condiciones de servicio. Esta versión no promete cobertura completa de todos los cajeros de Colombia.

## Fuentes de redes consultadas

- Servibanca: [localizador de cajeros](https://www.servibanca.com.co/cajeros) y [entidades participantes](https://www.servibanca.com.co/entidades-participantes/quienes-son).
- Red Aval / ATH: [buscador de puntos Grupo Aval](https://www.grupoaval.com/BuscadordePuntosAval/) y [Red Aval](https://www.redaval.com.co/).
- Nequi: [canales oficiales](https://www.nequi.com.co/personas/usa-tu-plata/canales-nequi).
- BBVA y Bancamía: [cajeros BBVA](https://www.bbva.com.co/personas/servicios-digitales/cajeros.html).
- Las relaciones de entidades son datos de filtro, no promesas de que todos sus clientes puedan retirar sin costo en cada punto.

## Regeocodificación local del catálogo

- Requiere Docker Desktop, el extracto oficial de datos abiertos de OpenStreetMap Colombia y una instancia Photon local en `http://127.0.0.1:2322`.
- Ejecutar `node scripts/geocode-atm-directory.mjs`. Los resultados se guardan en el JSON de datos del repositorio; el caché de la pasada queda en la carpeta temporal del sistema.
- Para repetir búsquedas que previamente no encontraron una coincidencia y probar hasta 20 candidatos locales: `FINANZA_RETRY_NULLS=1 node scripts/geocode-atm-directory.mjs` (en PowerShell: `$env:FINANZA_RETRY_NULLS='1'; node scripts/geocode-atm-directory.mjs`).
- Las coincidencias aproximadas o por POI deben mostrarse como tales. Direcciones sin resultado confiable permanecen en el directorio y no reciben pin inventado.

## Entidades participantes en la ficha del cajero

- Cuando los datos permiten identificar la red, la ficha del pin muestra los isotipos y nombres de sus entidades participantes. La lista completa de Servibanca se despliega bajo demanda; las redes con listas cortas aparecen completas.
- Las listas indican participación o acceso a canales según la fuente oficial, no garantizan que una tarjeta/producto específico permita retirar en cada punto ni que la transacción sea gratuita.
- Antes de confirmar un retiro, la persona debe revisar la tarifa y el límite que muestra el cajero y consultar las condiciones de su entidad emisora.
- Bancolombia Conecta no se presenta como red de cajeros: es una plataforma de integración de servicios financieros para empresas. No se infiere de ello que una ubicación acepte retiros de una entidad.
- Fuentes consultadas: [entidades participantes de Servibanca](https://www.servibanca.com.co/entidades-participantes/quienes-son), [preguntas frecuentes y tarifas de Servibanca](https://www.servibanca.com.co/preguntas-frecuentes), [buscador de puntos Grupo Aval](https://www.grupoaval.com/BuscadordePuntosAval/), [canales Nequi](https://www.nequi.com.co/personas/usa-tu-plata/canales-nequi) y [Bancolombia Conecta](https://www.bancolombia.com/negocios/canales/conecta).
