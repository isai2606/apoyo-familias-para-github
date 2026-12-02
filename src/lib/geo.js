/* Ubicaciones referenciales.
   Si el administrador fijó coordenadas exactas, se usan tal cual. Si no, usamos
   el centro aproximado de la comuna y dispersamos los puntos de forma
   determinista: el mismo lugar cae siempre en el mismo sitio. */

const COMMUNES = {
  'la pintana': { lat: -33.5901, lng: -70.6341, label: 'La Pintana' },
  'puente alto': { lat: -33.611, lng: -70.575, label: 'Puente Alto' },
  'santiago': { lat: -33.4489, lng: -70.6693, label: 'Santiago' },
  'san bernardo': { lat: -33.5924, lng: -70.6999, label: 'San Bernardo' },
  'el bosque': { lat: -33.5667, lng: -70.6667, label: 'El Bosque' },
  'la cisterna': { lat: -33.5317, lng: -70.6633, label: 'La Cisterna' },
  'san ramón': { lat: -33.5333, lng: -70.6333, label: 'San Ramón' },
  'la granja': { lat: -33.5417, lng: -70.6333, label: 'La Granja' },
  'macul': { lat: -33.4833, lng: -70.6, label: 'Macul' },
  'ñuñoa': { lat: -33.4561, lng: -70.5975, label: 'Ñuñoa' },
  'providencia': { lat: -33.4264, lng: -70.6156, label: 'Providencia' },
  'las condes': { lat: -33.4095, lng: -70.5676, label: 'Las Condes' },
  'maipú': { lat: -33.5167, lng: -70.7667, label: 'Maipú' },
  'pudahuel': { lat: -33.4333, lng: -70.7333, label: 'Pudahuel' },
  'cerrillos': { lat: -33.5167, lng: -70.7167, label: 'Cerrillos' },
  'estación central': { lat: -33.45, lng: -70.7, label: 'Estación Central' },
  'recoleta': { lat: -33.4167, lng: -70.6333, label: 'Recoleta' },
  'independencia': { lat: -33.4167, lng: -70.65, label: 'Independencia' },
  'conchalí': { lat: -33.3833, lng: -70.6667, label: 'Conchalí' },
  'renca': { lat: -33.4, lng: -70.7167, label: 'Renca' },
  'quilicura': { lat: -33.3667, lng: -70.7167, label: 'Quilicura' },
  'peñalolén': { lat: -33.4833, lng: -70.5333, label: 'Peñalolén' },
  'la florida': { lat: -33.5206, lng: -70.5958, label: 'La Florida' },
};

const FALLBACK = { lat: -33.4489, lng: -70.6693, label: 'Santiago' };

export function normalizeCommune(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

export function communeCenter(commune) {
  return COMMUNES[normalizeCommune(commune)] || FALLBACK;
}

export function communeLabel(commune) {
  const key = normalizeCommune(commune);
  if (COMMUNES[key]) return COMMUNES[key].label;
  return String(commune || 'Santiago');
}

/* Hash entero a partir de una semilla. */
function hash(seed) {
  let value = 0;
  const text = String(seed || '');
  for (let index = 0; index < text.length; index += 1) {
    value = (value * 31 + text.charCodeAt(index)) | 0;
  }
  return Math.abs(value);
}

/* Desplazamiento de hasta ~1,4 km, siempre igual para la misma ficha. */
export function referenceCoords(commune, seed = '') {
  const center = communeCenter(commune);
  const value = hash(`${normalizeCommune(commune)}:${seed}`);
  const angle = (value % 360) * (Math.PI / 180);
  const radius = 0.0035 + ((value >> 9) % 100) / 100 * 0.009;
  return {
    lat: Number((center.lat + Math.sin(angle) * radius).toFixed(5)),
    lng: Number((center.lng + Math.cos(angle) * radius).toFixed(5)),
  };
}

/* Punto listo para el mapa y para las fichas.
   Si el administrador fijó coordenadas, se usan tal cual. Si no, se cae al
   centro de la comuna con dispersión determinista (comportamiento anterior). */
export function mapPoint({ id, kind, name, detail, commune, phone, url, seed, lat, lng }) {
  const hasValue =
    lat !== null && lat !== undefined && lat !== '' && lng !== null && lng !== undefined && lng !== '';
  const exactLat = hasValue ? Number(lat) : NaN;
  const exactLng = hasValue ? Number(lng) : NaN;
  const hasExact =
    Number.isFinite(exactLat) &&
    Number.isFinite(exactLng) &&
    Math.abs(exactLat) <= 90 &&
    Math.abs(exactLng) <= 180;

  const coords = hasExact
    ? { lat: Number(exactLat.toFixed(6)), lng: Number(exactLng.toFixed(6)) }
    : referenceCoords(commune, seed || `${kind}-${id}-${name}`);

  return {
    id: `${kind}-${id}`,
    kind,
    name,
    detail: detail || '',
    commune: communeLabel(commune),
    phone: phone || '',
    url: url || '',
    lat: coords.lat,
    lng: coords.lng,
    exact: hasExact,
  };
}
