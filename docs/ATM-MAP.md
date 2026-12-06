# Mapa de cajeros

## Fuentes y funcionamiento

- El mapa vectorial usa el estilo Fiord de OpenFreeMap y MapLibre GL JS. MapLibre requiere el worker JavaScript correspondiente a la versión instalada; Next.js debe resolverlo como un asset del mismo origen con `setWorkerUrl`.
- La búsqueda de municipios usa Nominatim para obtener el centro y el área del lugar, y consulta cajeros etiquetados en OpenStreetMap mediante Overpass. La búsqueda solo se ejecuta al enviar el formulario, nunca como autocompletado.
- Se cachean los resultados de ciudad durante 30 días y los puntos de cajero durante 6 horas en el navegador. La persona puede buscar una ciudad sin conceder ubicación; el GPS solo se solicita tras pulsar «Usar mi ubicación».
- La ficha abre Google Maps con las coordenadas del punto cuando se pulsa «Cómo llegar».

## Límites conocidos

- La cobertura y las direcciones dependen de las etiquetas disponibles en OpenStreetMap; no todos los cajeros incluyen dirección, entidad, horario, accesibilidad o tarjetas.
- OpenFreeMap, Nominatim y Overpass son servicios externos compartidos y pueden fallar, tardar o limitar peticiones. Nominatim exige como máximo una consulta por segundo para la aplicación, atribución visible, identificación de la aplicación y caché. Mantener la búsqueda manual evita autocompletado, pero un despliegue con uso sostenido debe usar un geocodificador contratado o propio y caché/rate limit centralizado.
- Google Maps recibe las coordenadas del cajero cuando la persona abre la ruta.
- Los datos incorporados desde `lib/verified-atms.ts` deben llevar coordenadas, dirección y fuente verificadas; no completar direcciones por inferencia.
