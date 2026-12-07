import { readFile, writeFile, rename } from 'node:fs/promises';
import { setTimeout as sleep } from 'node:timers/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';

// One-time, local batch geocoding for FINANZA's public ATM directory.
// Start a self-hosted Photon instance for Colombia at localhost:2322 first.
// This script intentionally never calls the shared Photon/Nominatim servers.
const root = resolve(import.meta.dirname, '..');
const sourcePath = resolve(root, 'data/atm-directory.json');
const cachePath = resolve(tmpdir(), 'finanza-atm-photon-geocode-cache.json');
const tempPath = `${sourcePath}.tmp`;
const photonUrl = process.env.FINANZA_PHOTON_URL || 'http://127.0.0.1:2322/api/';
const concurrency = Math.max(1, Math.min(8, Number(process.env.FINANZA_GEOCODE_CONCURRENCY || 4)));
const userAgent = 'FINANZA ATM directory offline geocoder/1.0';
const genericTokens = new Set(['CENTRO','COMERCIAL','BANCO','CAJERO','CAJEROS','ATM','OFICINA','SUCURSAL','LOCAL','COLOMBIA','CO','DE','LA','EL','LOS','LAS','DEL','Y','VIA','KILOMETRO','KM']);

const normalize = (value = '') => value
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim()
  .replace(/\bCRA\b/g, 'CARRERA').replace(/\bCR\b/g, 'CARRERA')
  .replace(/\bCLL?\b/g, 'CALLE').replace(/\bAV\b/g, 'AVENIDA');

const directory = JSON.parse(await readFile(sourcePath, 'utf8'));
let cache = {};
try { cache = JSON.parse(await readFile(cachePath, 'utf8')); } catch {}

const keyFor = (entry) => normalize([entry.name, entry.address, entry.city, entry.department, 'Colombia'].join('|'));
const queryFor = (entry, withName = true) => [withName ? entry.name : '', entry.address, entry.city, entry.department, 'Colombia'].filter(Boolean).join(', ');
const expectedHouseFor = (entry) => {
  const afterHash = entry.address.split('#').slice(1).join('#');
  const match = afterHash.match(/^\s*(\d+[A-Z]?(?:\s*[- ]\s*\d+[A-Z]?)?)/i);
  return match ? normalize(match[1]) : '';
};

function labelFor(properties) {
  return [properties.name, properties.housenumber, properties.street, properties.city, properties.district, properties.state, properties.country]
    .filter(Boolean).filter((value, index, values) => values.indexOf(value) === index).join(', ');
}

function bestCandidate(entry, features = []) {
  const city = normalize(entry.city);
  const department = normalize(entry.department);
  const cityTokens = new Set(`${city} ${department}`.split(' ').filter(Boolean));
  const wantedHouse = expectedHouseFor(entry);
  const wantedStreet = normalize(entry.address.split('#')[0].split(',')[0]);
  const wantedLocationTokens = `${entry.name} ${entry.address}`.split(/[,/#]/).map(normalize).join(' ').split(' ')
    .filter((token) => token.length >= 4 && !genericTokens.has(token) && !cityTokens.has(token));

  return features.map((feature) => {
    const properties = feature.properties;
    const coordinates = feature.geometry?.coordinates;
    if (!properties || properties.countrycode?.toUpperCase() !== 'CO' || !coordinates || coordinates.length !== 2) return null;
    const [lon, lat] = coordinates.map(Number);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -5.5 || lat > 13.5 || lon < -82 || lon > -66.5) return null;

    const placeLabel = normalize(labelFor(properties));
    const localities = [properties.city, properties.town, properties.village, properties.municipality, properties.county]
      .map(normalize).filter(Boolean);
    const cityMatch = localities.some((value) => value === city || value.includes(city) || city.includes(value)) || placeLabel.includes(city);
    if (!cityMatch) return null;

    const type = normalize(properties.type || '');
    const broadTypes = new Set(['CITY','TOWN','VILLAGE','COUNTY','STATE','ADMINISTRATIVE','MUNICIPALITY','COUNTRY','POSTCODE','REGION','DISTRICT','LOCALITY']);
    if (broadTypes.has(type)) return null;

    const candidateHouse = normalize(properties.housenumber || '');
    const houseMatch = Boolean(wantedHouse && candidateHouse && candidateHouse === wantedHouse);
    const candidateStreet = normalize(properties.street || '');
    const streetMatch = Boolean(wantedStreet && candidateStreet && (wantedStreet.includes(candidateStreet) || candidateStreet.includes(wantedStreet)));
    const candidateNameTokens = new Set(normalize(properties.name || '').split(' ').filter(Boolean));
    const nameMatch = wantedLocationTokens.some((token) => candidateNameTokens.has(token));
    const isAtm = normalize(properties.osm_key || '') === 'AMENITY' && normalize(properties.osm_value || '') === 'ATM';
    if (!houseMatch && !streetMatch && !nameMatch && !isAtm) return null;

    const precision = isAtm || (houseMatch && streetMatch) ? 'address' : nameMatch ? 'poi' : 'approximate';
    const score = (isAtm ? 10 : 0) + (houseMatch ? 8 : 0) + (streetMatch ? 4 : 0) + (nameMatch ? 5 : 0);
    return { lat, lon, label: labelFor(properties) || queryFor(entry), precision, source: 'OpenStreetMap Photon Colombia (2026-11-30)', score };
  }).filter(Boolean).sort((a, b) => b.score - a.score)[0] || null;
}

async function search(query) {
  const params = new URLSearchParams({ q: `${query}, Colombia`, limit: '20' });
  const response = await fetch(`${photonUrl}?${params}`, {
    headers: { 'User-Agent': userAgent, 'Accept-Language': 'en' },
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error(`Photon local HTTP ${response.status}`);
  return (await response.json()).features || [];
}

async function geocode(entry) {
  const primary = bestCandidate(entry, await search(queryFor(entry, true)));
  if (primary && primary.precision !== 'approximate') return primary;
  const fallback = bestCandidate(entry, await search(queryFor(entry, false)));
  return !primary || (fallback && fallback.score > primary.score) ? fallback : primary;
}

const groups = new Map();
for (const entry of directory) {
  const key = keyFor(entry);
  if (!groups.has(key)) groups.set(key, []);
  groups.get(key).push(entry);
}
const retryNulls = process.env.FINANZA_RETRY_NULLS === '1';
const pending = [...groups].filter(([key, entries]) => {
  const alreadyLocated = typeof entries[0].lat === 'number' && typeof entries[0].lon === 'number';
  return !alreadyLocated && (!(key in cache) || (retryNulls && cache[key] === null));
});
console.log(`FINANZA: ${directory.length} registros, ${groups.size} direcciones únicas; ${pending.length} sin coordenadas por revisar en Photon local; ${concurrency} consultas simultáneas.`);

let completed = 0;
let successful = 0;
let saveQueue = Promise.resolve();
const saveCache = () => {
  saveQueue = saveQueue.then(() => writeFile(cachePath, `${JSON.stringify(cache)}\n`, 'utf8'));
  return saveQueue;
};
let cursor = 0;
async function worker() {
  while (cursor < pending.length) {
    const index = cursor++;
    const [key, entries] = pending[index];
    try {
      cache[key] = await geocode(entries[0]);
      if (cache[key]) successful++;
    } catch (error) {
      cache[key] = null;
      console.warn(`Falló ${index + 1}/${pending.length}: ${entries[0].city} · ${error instanceof Error ? error.message : 'error desconocido'}`);
    }
    completed++;
    if (completed % 100 === 0 || completed === pending.length) {
      await saveCache();
      console.log(`Avance ${completed}/${pending.length}; ubicaciones aceptadas: ${successful}.`);
    }
  }
}
await Promise.all(Array.from({ length: concurrency }, () => worker()));
await saveQueue;

for (const entry of directory) {
  if (entry.coordinateSource === 'OpenStreetMap Nominatim') {
    delete entry.lat;
    delete entry.lon;
    delete entry.coordinateSource;
    delete entry.coordinatePrecision;
    delete entry.coordinateLabel;
  }
  const point = cache[keyFor(entry)];
  if (!point) continue;
  entry.lat = point.lat;
  entry.lon = point.lon;
  entry.coordinateSource = point.source;
  entry.coordinatePrecision = point.precision;
  entry.coordinateLabel = point.label;
}

await writeFile(tempPath, `${JSON.stringify(directory)}\n`, 'utf8');
await rename(tempPath, sourcePath);

const located = directory.filter((entry) => Number.isFinite(entry.lat) && Number.isFinite(entry.lon));
const counts = located.reduce((result, entry) => (result[entry.coordinatePrecision || 'unknown'] = (result[entry.coordinatePrecision || 'unknown'] || 0) + 1, result), {});
console.log(`Terminado: ${located.length}/${directory.length} con coordenadas.`);
for (const [precision, count] of Object.entries(counts)) console.log(`  ${precision}: ${count}`);
console.log(`Sin pin confiable: ${directory.length - located.length}. Caché reanudable: ${cachePath}`);
