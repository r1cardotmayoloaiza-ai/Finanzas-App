# Mapa de cajeros FINANZA

## Cómo funciona

- La aplicación usa MapLibre con el estilo Fiord de OpenFreeMap para dibujar el mapa propio. No requiere clave de Google, Apify ni cuenta de facturación.
- Al abrir Cajeros, el mapa muestra los puntos locales con coordenadas disponibles en Manizales. La persona también puede buscar cualquier ciudad o municipio de Colombia sin activar el GPS.
- Al buscar una ciudad se consultan el directorio FINANZA y los cajeros que OpenStreetMap publica en esa zona. El banco/red filtra ambos resultados; cuando una dirección del directorio no tiene coordenadas, FINANZA intenta geocodificar hasta 20 coincidencias bajo demanda y guarda el resultado en el navegador para reutilizarlo.
- Los pines abren una ficha con nombre, dirección disponible, entidad/fuente y un enlace de indicaciones. El enlace abre Google Maps; no se llama a Google Places ni a Maps JavaScript API.
- Los bancos que comparten red se pueden buscar por su nombre y por la red relacionada. Una relación de red no garantiza compatibilidad de tarjeta, tarifas ni disponibilidad del cajero.

## Datos incorporados y límites

- `data/atm-directory.json` conserva 5.084 registros de Servibanca, Davivienda y BBVA/Bancamía. Solo 16 registros tienen coordenadas en la base actual y esos puntos pertenecen a Manizales; están marcados como aproximados. Los demás se mantienen como direcciones y se ubican cuando el geocodificador consigue una coincidencia suficientemente precisa.
- Los listados recibidos tienen fechas de corte entre 2023 y 2024. No se deben presentar como un inventario vigente garantizado; las fuentes y fechas permanecen asociadas a los resultados.
- `Puntos-de-Recaudo-Banco-Contactar.xlsx` contiene corresponsales/puntos de recaudo, no cajeros automáticos. Se excluye de esta capa para no mostrar un corresponsal como ATM.
- No se inventan coordenadas ni se copian fichas de Google Maps. Si una dirección no se puede ubicar con confianza, sigue apareciendo en el directorio y no recibe un pin falso.

## Servicios gratuitos y disponibilidad

- OpenFreeMap publica estilos vectoriales gratuitos y utilizables comercialmente, pero su servicio público se ofrece sin SLA y puede cambiar o dejar de estar disponible.
- Nominatim, Photon y las instancias públicas de Overpass son servicios compartidos: pueden limitar peticiones, tardar o no tener datos suficientes. La búsqueda de ciudad usa Nominatim con respaldo Photon; direcciones del directorio se intentan ubicar con ambos, y se cachean resultados cuando es posible.
- Para disponibilidad garantizada, cobertura oficial completa o geocodificar masivamente todo el catálogo se necesitaría una fuente con coordenadas autorizada, infraestructura propia o un proveedor con condiciones de servicio. Esta versión no promete cobertura completa de todos los cajeros de Colombia.

## Fuentes de redes consultadas

- Servibanca: [localizador de cajeros](https://www.servibanca.com.co/cajeros) y [entidades participantes](https://www.servibanca.com.co/entidades-participantes/quienes-son).
- Red Aval / ATH: [buscador de puntos Grupo Aval](https://www.grupoaval.com/BuscadordePuntosAval/) y [Red Aval](https://www.redaval.com.co/).
- Nequi: [canales oficiales](https://www.nequi.com.co/personas/usa-tu-plata/canales-nequi).
- BBVA y Bancamía: [cajeros BBVA](https://www.bbva.com.co/personas/servicios-digitales/cajeros.html).
- Las relaciones de entidades son datos de filtro, no promesas de que todos sus clientes puedan retirar sin costo en cada punto.
