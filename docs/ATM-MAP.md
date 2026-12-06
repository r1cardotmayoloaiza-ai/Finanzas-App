# Mapa de cajeros

## Fuentes y funcionamiento

- El mapa vectorial usa el estilo Fiord de OpenFreeMap y MapLibre GL JS. MapLibre requiere el worker JavaScript correspondiente a la versión instalada; Next.js debe resolverlo como un asset del mismo origen con `setWorkerUrl`.
- La búsqueda de municipios usa Nominatim para obtener el centro y el área del lugar, y consulta cajeros etiquetados en OpenStreetMap mediante Overpass. La búsqueda solo se ejecuta al enviar el formulario, nunca como autocompletado.
- Se cachean los resultados de ciudad durante 30 días y los puntos de cajero durante 6 horas en el navegador. La persona puede buscar una ciudad sin conceder ubicación; el GPS solo se solicita tras pulsar «Usar mi ubicación».
- La ficha abre Google Maps con las coordenadas del punto cuando se pulsa «Cómo llegar».
- Si el directorio local no tiene coincidencias para la ciudad y entidad consultadas, el servidor puede ejecutar un Actor de Apify y normalizar sus resultados para el mismo mapa y listado. La clave nunca se envía al navegador; la consulta solo se habilita para una sesión autenticada. El limitador (5 solicitudes por minuto por usuario) y la caché de 10 minutos son de memoria por instancia, como protección básica; para escalar en Vercel se deben trasladar a almacenamiento compartido.

## Conector opcional de Apify

Configurar una sola variable en el servidor (`.env.local` o Vercel): `APIFY_ATM_CONFIG`. Su valor es un objeto JSON con `token`, `actorId` y, opcionalmente, `inputTemplate`. La plantilla debe coincidir con el esquema del Actor y puede usar `{{query}}`, `{{city}}`, `{{bank}}` y `{{country}}`. El formato listo para copiar está en `.env.example`. Por compatibilidad se siguen aceptando las variables anteriores separadas, pero no hacen falta para una instalación nueva.

El Actor debe consultar fuentes oficiales o autorizadas y devolver un arreglo de registros con, idealmente, nombre, banco/red, dirección, ciudad, departamento, latitud, longitud y URL de fuente. Se aceptan alias comunes como `title`, `operator`, `formattedAddress`, `latitude`, `longitude` o coordenadas GeoJSON `[longitud, latitud]`. Los puntos fuera de Colombia se descartan. Direcciones sin coordenadas aparecen como resultados y solo se dibujan al geocodificarse con precisión suficiente.

La integración no elige ni crea un Actor por sí sola: el esquema de entrada y la cobertura dependen del Actor configurado. No usar un Actor que copie Google Maps para almacenar/republicar sus nombres, direcciones o coordenadas en este mapa; Google restringe esa extracción fuera de sus servicios. El plan gratuito de Apify tiene cuota limitada y los Actors pueden cobrar por separado. Si faltan variables, el mapa conserva la búsqueda local y muestra que el respaldo aún no está configurado.

## Límites conocidos

- La cobertura y las direcciones dependen de las etiquetas disponibles en OpenStreetMap; no todos los cajeros incluyen dirección, entidad, horario, accesibilidad o tarjetas.
- OpenFreeMap, Nominatim y Overpass son servicios externos compartidos y pueden fallar, tardar o limitar peticiones. Nominatim exige como máximo una consulta por segundo para la aplicación, atribución visible, identificación de la aplicación y caché. Mantener la búsqueda manual evita autocompletado, pero un despliegue con uso sostenido debe usar un geocodificador contratado o propio y caché/rate limit centralizado.
- Google Maps recibe las coordenadas del cajero cuando la persona abre la ruta.
- Los datos incorporados desde `lib/verified-atms.ts` deben llevar coordenadas, dirección y fuente verificadas; no completar direcciones por inferencia.

## Redes y fuentes consultadas (6 de diciembre de 2026)

- **Servibanca / Red Verde:** el localizador oficial ofrece búsqueda por departamento, municipio y tipo de cajero. La lista vigente de entidades participantes incluye Lulo Bank, Bancoomeva, Banco Falabella, Banco Caja Social, Banco Agrario, Itaú, Bancamía, Davivienda, Scotiabank Colpatria, Banco de Bogotá, Banco de Occidente, Banco Popular, AV Villas y otras entidades. Esta relación sirve para filtrar cajeros Servibanca por banco; no promete tarifa cero ni compatibilidad de toda tarjeta. Fuentes: [localizador de cajeros Servibanca](https://www.servibanca.com.co/cajeros) y [entidades participantes](https://www.servibanca.com.co/entidades-participantes/quienes-son).
- **Red Aval / ATH:** se identifica como la red de cajeros de Banco de Bogotá, Banco de Occidente, Banco Popular y AV Villas. La billetera dale! confirma retiros en esa red. Fuentes: [buscador de puntos Grupo Aval](https://www.grupoaval.com/BuscadordePuntosAval/), [Red Aval](https://www.redaval.com.co/) y [canales de retiro dale!](https://www.dale.com.co/node/?page=14).
- **Nequi:** la guía oficial indica retiros en cajeros Bancolombia; los corresponsales no se deben mostrar como cajeros. Fuente: [canales Nequi](https://www.nequi.com.co/personas/usa-tu-plata/canales-nequi).
- **BBVA / Bancamía:** BBVA confirma que tiene convenio con los cajeros Bancamía y su informe de gestión describe el uso compartido de cajeros. Fuente: [cajeros BBVA](https://www.bbva.com.co/personas/servicios-digitales/cajeros.html) e [informe individual 2024](https://www.bbva.com.co/content/dam/public-web/colombia/documents/home/body/inversionista/espanol/informacion-relevante/2025/Informe-Separado-BBVA-Colombia-2024.pdf).
- Los buscadores de Banco Caja Social, Bancolombia, Bancoomeva y Banco Falabella se consultaron como directorios oficiales. Sus páginas cargan datos de puntos de forma interactiva; el texto público que se puede revisar no equivale a una descarga completa de coordenadas.
- `Citibank ATM Locations` alojado en `banklocationmaps.com` es un directorio de terceros, no un localizador oficial de Citi.

### Archivos recibidos

- `Puntos-de-Recaudo-Banco-Contactar.xlsx` tiene 969.259 filas de puntos en 1.023 municipios. Sus convenios son principalmente Banco de Occidente - Punto Red, Supergiros, Punto de Pago, Efecty y otros corresponsales/recaudadores. **No es un directorio de cajeros**; debe quedar fuera del mapa de cajeros para no confundir a quien busca un ATM. Puede servir para una futura capa independiente de corresponsales, con filtros y categoría propios.
- `total_red_cajeros_a_marzo_31_2023_svb.pdf` se titula explícitamente como listado Servibanca al 31 de marzo de 2023. Es una copia histórica; no se carga como ubicación vigente sin contrastarla con el localizador actual.
- `PLANTILLA-CAJEROS-BBVA.pdf` identifica cajeros BBVA/Bancamía y fue creado en octubre de 2024. `lista-de-cajeros.pdf` es un directorio Davivienda creado en noviembre de 2024. Ambos contienen direcciones, pero no coordenadas; por antigüedad y falta de coordenadas no se convierten en pines actuales por aproximación.
- Los PDFs de cajeros se pueden usar como candidatos de revisión, con fecha y fuente preservadas. Para fijarlos automáticamente en el mapa hacen falta coordenadas verificadas o una geocodificación de dirección validada; no se deben reemplazar por un pin en el centro del municipio.

### Restricción sobre Google Maps

No se debe raspar Google Maps para copiar en masa nombres, direcciones o coordenadas y republicarlos en el mapa propio. Google prohíbe exportar/extraer ese contenido para uso fuera de sus servicios. La aplicación puede abrir Google Maps para rutas; si se usa Places, sus resultados deben respetar las políticas de visualización y almacenamiento de Google. Para el mapa propio se usan directorios autorizados de los bancos/redes o fuentes de datos reutilizables. Referencia: [políticas oficiales de Places API](https://developers.google.com/maps/documentation/places/web-service/policies).
