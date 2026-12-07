// Relaciones entre entidades y redes. Son relaciones de acceso/participación,
// no una garantía de gratuidad, disponibilidad o compatibilidad de cada tarjeta.
export const SERVIBANCA_PARTICIPANTS = [
  'Banco Agrario', 'Banco Caja Social', 'Banco Cooperativo Coopcentral',
  'Davivienda', 'Bancamía', 'Banco Falabella', 'GNB Sudameris',
  'Banco Pichincha', 'Serfinanza', 'Banco Unión', 'Bancoomeva', 'Cafam',
  'Compensar', 'Coasmedas', 'Confiar', 'Financiera Comultrasan',
  'Cavipetrol', 'Itaú', 'Lulo Bank', 'MiBanco', 'Movii',
  'Recaudos de Valores', 'Scotiabank Colpatria', 'Ding', 'Visionamos',
  'Bold', 'AV Villas', 'Banco Popular', 'Banco de Occidente',
  'Banco de Bogotá', 'JFK Cooperativa Financiera',
];

export const RED_AVAL_BANKS = [
  'Banco de Bogotá', 'Banco de Occidente', 'Banco Popular', 'AV Villas',
];

const aliases = {
  'servibanca': ['red verde'],
  'red verde': ['servibanca'],
  'lulo': ['servibanca', 'red verde'],
  'lulo bank': ['servibanca', 'red verde'],
  'banco agrario': ['servibanca', 'red verde'],
  'banco caja social': ['servibanca', 'red verde'],
  'banco cooperativo coopcentral': ['servibanca', 'red verde'],
  'bancoomeva': ['servibanca', 'red verde'],
  'banco falabella': ['servibanca', 'red verde'],
  'bancamia': ['servibanca', 'red verde', 'bbva'],
  'banco pichincha': ['servibanca', 'red verde'],
  'serfinanza': ['servibanca', 'red verde'],
  'banco union': ['servibanca', 'red verde'],
  'gnb sudameris': ['servibanca', 'red verde'],
  'scotiabank colpatria': ['servibanca', 'red verde'],
  'mibanco': ['servibanca', 'red verde'],
  'movii': ['servibanca', 'red verde'],
  'ding': ['servibanca', 'red verde'],
  'bold': ['servibanca', 'red verde'],
  'itau': ['servibanca', 'red verde'],
  'bbva': ['bancamia'],
  'nequi': ['bancolombia'],
  'red aval / ath': ['red aval', 'ath', 'banco de bogota', 'banco de occidente', 'banco popular', 'av villas'],
  'red aval': ['ath', 'banco de bogota', 'banco de occidente', 'banco popular', 'av villas'],
  'ath': ['red aval', 'banco de bogota', 'banco de occidente', 'banco popular', 'av villas'],
  'banco de bogota': ['red aval', 'ath'],
  'banco de occidente': ['red aval', 'ath'],
  'banco popular': ['red aval', 'ath'],
  'av villas': ['red aval', 'ath'],
  'dale': ['red aval', 'ath', 'banco de bogota', 'banco de occidente', 'banco popular', 'av villas'],
};

export const normalizeAtmText = value => String(value || '')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
  .replace(/[!.,]/g, ' ').replace(/\s+/g, ' ');

const expand = term => {
  const key = normalizeAtmText(term);
  const expanded = [key, ...(aliases[key] || [])];
  if (key.startsWith('banco de ')) expanded.push(key.slice('banco de '.length));
  if (key.startsWith('banco ')) expanded.push(key.slice('banco '.length));
  return [...new Set(expanded.map(normalizeAtmText).filter(Boolean))];
};

export function matchesAtmNetwork(text, query) {
  const value = normalizeAtmText(text);
  if (!value) return false;
  const normalizedQuery = normalizeAtmText(query);
  if (!normalizedQuery) return true;
  return expand(normalizedQuery).some(term => value.includes(term));
}

export function networkForAtmEntity(entity) {
  const key = normalizeAtmText(entity);
  if (key === 'nequi') return 'Bancolombia';
  if (key === 'dale') return 'Red Aval / ATH';
  if (key === 'bbva') return 'BBVA / Bancamía';
  if (key === 'bancamia') return 'Servibanca / cajeros BBVA compartidos';
  if (SERVIBANCA_PARTICIPANTS.some(name => normalizeAtmText(name) === key)) return 'Servibanca';
  if (RED_AVAL_BANKS.some(name => normalizeAtmText(name) === key)) return 'Red Aval / ATH';
  return null;
}
