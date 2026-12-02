/**
 * @file generate-continents.mjs
 * @description Genera los paths SVG aislados por continente (`europe`, `americas`, `asia`,
 * `africa`, `oceania`) a partir de Natural Earth 1:50m (paquete `world-atlas`).
 *
 * Uso (una sola vez, fuera del bundle de la app):
 *   mkdir geo && cd geo && npm init -y
 *   npm i world-atlas@2 topojson-client world-countries polygon-clipping
 *   node ../art-discovery/scripts/generate-continents.mjs
 *
 * Salida: `src/data/continents/<id>.ts` con un único `d` por continente en el sistema
 * de coordenadas del viewBox común `0 0 360 150` (x = lng + 180, y = 85 - lat), que es
 * exactamente el espacio que usa `utils/mapProjection.ts`.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(path.join(process.cwd(), 'package.json'));
const { feature } = require('topojson-client');
const polygonClipping = require('polygon-clipping');
const topology = JSON.parse(readFileSync(require.resolve('world-atlas/countries-50m.json'), 'utf8'));
const countries = require('world-countries');

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(SCRIPT_DIR, '..', 'src', 'data', 'continents');
const WRITE_PREVIEW = process.argv.includes('--preview');

const LAT_TOP = 85;
const LAT_BOTTOM = -65;
const MIN_ISLAND_AREA = 0.07; // grados² (≈ 850 km²)
const MIN_HOLE_AREA = 0.4;
const SIMPLIFY_TOLERANCE = Number(process.env.TOL ?? 0.045); // grados

/** Máscara de Europa: Novaya Zemlya, Urales, río Ural, Caspio, Cáucaso, Mar Negro, Bósforo, Mármara, Dardanelos. */
const EUROPE_MASK = [
  [72, 90], [72, 78], [70, 76.5], [66, 73.5], [64.5, 70.6], [67.0, 69.4], [66.4, 68.4], [63.0, 66.7],
  [60.5, 65.5], [59.3, 64.9], [59.2, 63.5], [59.2, 61.5], [59.5, 60.0], [59.7, 58.0], [59.8, 56.5],
  [59.5, 55.2], [58.5, 54.0], [58.5, 52.5], [58.6, 51.3], [57.0, 51.1], [55.1, 51.8], [53.0, 51.2],
  [51.4, 51.3], [51.6, 50.0], [51.9, 48.5], [51.9, 47.1], [51.7, 46.6], [50.4, 46.0], [49.6, 44.5],
  [49.8, 42.5], [49.5, 41.0], [47.9, 41.1], [46.3, 41.5], [44.5, 42.2], [42.4, 42.9], [40.3, 43.1],
  [38.5, 43.3], [36.0, 43.0], [29.15, 41.25], [28.98, 41.0], [28.5, 40.78], [27.5, 40.55],
  [26.7, 40.375], [26.38, 40.165], [26.19, 40.03], [25.6, 39.6], [25.4, 38.3], [26.0, 36.8],
  [26.5, 35.8], [26.5, 33.0], [-30, 33], [-30, 90],
];

/** Máscara del Sinaí (Asia): al este del canal de Suez y del golfo de Suez. */
const SINAI_MASK = [
  [32.4, 31.6], [32.33, 31.25], [32.55, 29.95], [32.9, 29.3], [33.35, 28.6], [33.85, 27.95],
  [34.0, 27.55], [40.0, 27.55], [40.0, 31.6],
];

const REGION_BY_UN = { Africa: 'africa', Americas: 'americas', Asia: 'asia', Europe: 'europe', Oceania: 'oceania' };
const baseRegion = new Map();
for (const c of countries) {
  const r = REGION_BY_UN[c.region];
  if (r) baseRegion.set(c.ccn3, r);
}
// Correcciones geográficas
baseRegion.set('196', 'asia'); // Chipre (geográficamente en Asia)

const NAME_FALLBACK = {
  Kosovo: 'europe',
  'N. Cyprus': 'asia',
  Somaliland: 'africa',
  'Siachen Glacier': 'asia',
};

const TRANSCONTINENTAL_EUROPE_CUT = new Set(['643', '792', '398']); // Rusia, Turquía, Kazajistán
const EGYPT = '818';

const ringArea = (ring) => {
  let a = 0;
  for (let i = 0; i < ring.length - 1; i++) a += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
  return Math.abs(a) / 2;
};

const centroid = (ring) => {
  let sx = 0, sy = 0;
  for (let i = 0; i < ring.length - 1; i++) { sx += ring[i][0]; sy += ring[i][1]; }
  const n = ring.length - 1;
  return [sx / n, sy / n];
};

const inBox = ([x, y], [x0, x1, y0, y1]) => x >= x0 && x <= x1 && y >= y0 && y <= y1;

/** Región de un polígono "suelto" según país + posición (territorios de ultramar, islas). */
function classifyPolygon(ccn3, base, polygon) {
  const c = centroid(polygon[0]);
  const [lng, lat] = c;
  if (inBox(c, [-19, -13, 27, 30]) || inBox(c, [-18, -16, 32, 33.5])) return 'africa'; // Canarias y Madeira
  if (inBox(c, [40, 62, -30, -3]) && base !== 'asia') return 'africa'; // Mascareñas, Comores, Seychelles
  if (base === 'europe' && lng < -35) return 'americas'; // Guayana Francesa, Antillas
  if (base === 'europe' && lng > 62 && lat < -30) return null; // Kerguelen y similares
  if (base === 'americas' && lng < -140 && lat < 25) return 'oceania'; // Hawái, Polinesia
  if (ccn3 === '360' && lng >= 130.5) return 'oceania'; // Papúa occidental (isla de Nueva Guinea)
  return base;
}

/**
 * Los anillos esféricos de world-atlas que cruzan el antimeridiano contienen saltos de ±360°.
 * Se "desenrollan" (longitudes continuas) y se parten en 180° para obtener polígonos planos.
 */
function splitAntimeridian(polygon) {
  let crosses = false;
  const unwrapped = polygon.map((ring) => {
    const out = [ring[0].slice()];
    for (let i = 1; i < ring.length; i++) {
      let lng = ring[i][0];
      const prev = out[i - 1][0];
      while (lng - prev > 180) { lng -= 360; crosses = true; }
      while (lng - prev < -180) { lng += 360; crosses = true; }
      out.push([lng, ring[i][1]]);
    }
    return out;
  });
  if (!crosses) return [polygon];
  const minLng = Math.min(...unwrapped.flat().map((p) => p[0]));
  const base = minLng < -180 ? unwrapped.map((r) => r.map(([x, y]) => [x + 360, y])) : unwrapped;
  const box = (x0, x1) => [[[x0, -90], [x1, -90], [x1, 90], [x0, 90], [x0, -90]]];
  const result = [];
  for (const [x0, x1, shift] of [[-180, 180, 0], [180, 540, -360]]) {
    for (const piece of polygonClipping.intersection([base], [box(x0, x1)])) {
      result.push(piece.map((ring) => ring.map(([x, y]) => [x + shift, y])));
    }
  }
  return result;
}

function toPolygons(geometry) {
  const raw = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  return raw.flatMap(splitAntimeridian);
}

const buckets = { europe: [], americas: [], asia: [], africa: [], oceania: [] };
const unmatched = [];

const collection = feature(topology, topology.objects.countries);
for (const f of collection.features) {
  const ccn3 = f.id === undefined ? undefined : String(f.id).padStart(3, '0');
  const name = f.properties.name;
  const base = (ccn3 && baseRegion.get(ccn3)) ?? NAME_FALLBACK[name];
  if (!base) {
    unmatched.push(name);
    continue;
  }
  const polys = toPolygons(f.geometry);

  if (ccn3 && TRANSCONTINENTAL_EUROPE_CUT.has(ccn3)) {
    const eu = polygonClipping.intersection(polys, [EUROPE_MASK.concat([EUROPE_MASK[0]])]);
    const as = polygonClipping.difference(polys, [EUROPE_MASK.concat([EUROPE_MASK[0]])]);
    buckets.europe.push(...eu);
    buckets.asia.push(...as);
    continue;
  }
  if (ccn3 === EGYPT) {
    const mask = [SINAI_MASK.concat([SINAI_MASK[0]])];
    buckets.asia.push(...polygonClipping.intersection(polys, mask));
    buckets.africa.push(...polygonClipping.difference(polys, mask));
    continue;
  }
  for (const polygon of polys) {
    const region = classifyPolygon(ccn3, base, polygon);
    if (region) buckets[region].push(polygon);
  }
}
if (unmatched.length) console.warn('Países sin región (omitidos):', unmatched.join(', '));

// ---------- Simplificación Douglas-Peucker ----------
function dp(points, tol) {
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  const tolSq = tol * tol;
  while (stack.length) {
    const [s, e] = stack.pop();
    let maxD = 0, idx = -1;
    const [x1, y1] = points[s];
    const [x2, y2] = points[e];
    const dx = x2 - x1, dy = y2 - y1;
    const len2 = dx * dx + dy * dy;
    for (let i = s + 1; i < e; i++) {
      const [px, py] = points[i];
      let d;
      if (len2 === 0) d = (px - x1) ** 2 + (py - y1) ** 2;
      else {
        const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2));
        d = (px - (x1 + t * dx)) ** 2 + (py - (y1 + t * dy)) ** 2;
      }
      if (d > maxD) { maxD = d; idx = i; }
    }
    if (maxD > tolSq && idx !== -1) {
      keep[idx] = 1;
      stack.push([s, idx], [idx, e]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

function simplifyRing(ring, tol) {
  const open = ring.slice(0, -1);
  // Dividir el anillo en el punto más lejano al primero para estabilizar DP en anillos cerrados.
  let far = 0, best = -1;
  for (let i = 1; i < open.length; i++) {
    const d = (open[i][0] - open[0][0]) ** 2 + (open[i][1] - open[0][1]) ** 2;
    if (d > best) { best = d; far = i; }
  }
  if (far === 0) return null;
  const a = dp(open.slice(0, far + 1), tol);
  const b = dp(open.slice(far).concat([open[0]]), tol);
  const out = a.slice(0, -1).concat(b.slice(0, -1));
  return out.length >= 3 ? out.concat([out[0]]) : null;
}

// ---------- Serialización SVG ----------
const q = (n) => Math.round(n * 100);
const fmt = (hundredths) => {
  if (hundredths === 0) return '0';
  const sign = hundredths < 0 ? '-' : '';
  const abs = Math.abs(hundredths);
  const intPart = Math.trunc(abs / 100);
  const fracPart = abs % 100;
  if (fracPart === 0) return `${sign}${intPart}`;
  const fracStr = fracPart % 10 === 0 ? String(fracPart / 10) : String(fracPart).padStart(2, '0');
  const intStr = intPart === 0 ? '' : String(intPart);
  return `${sign}${intStr}.${fracStr}`;
};

function ringToPath(ring) {
  const pts = ring.slice(0, -1).map(([lng, lat]) => [q(lng + 180), q(LAT_TOP - lat)]);
  const dedup = pts.filter((p, i) => i === 0 || p[0] !== pts[i - 1][0] || p[1] !== pts[i - 1][1]);
  if (dedup.length < 3) return '';
  let d = `M${fmt(dedup[0][0])} ${fmt(dedup[0][1])}l`;
  let prev = dedup[0];
  let first = true;
  for (let i = 1; i < dedup.length; i++) {
    const dx = fmt(dedup[i][0] - prev[0]);
    const dy = fmt(dedup[i][1] - prev[1]);
    d += (first || dx.startsWith('-') ? '' : ' ') + dx + (dy.startsWith('-') ? '' : ' ') + dy;
    first = false;
    prev = dedup[i];
  }
  return d + 'z';
}

const NAMES = { europe: 'EUROPE', americas: 'AMERICAS', asia: 'ASIA', africa: 'AFRICA', oceania: 'OCEANIA' };
mkdirSync(OUT_DIR, { recursive: true });
const previewPaths = {};
let totalPoints = 0;

for (const [region, polys] of Object.entries(buckets)) {
  const merged = polygonClipping.union(polys);
  const prepared = [];
  for (const polygon of merged) {
    const [outer, ...holes] = polygon;
    const clat = centroid(outer)[1];
    if (clat < LAT_BOTTOM || clat > LAT_TOP) continue;
    if (ringArea(outer) < MIN_ISLAND_AREA) continue;
    const rings = [simplifyRing(outer, SIMPLIFY_TOLERANCE)];
    for (const h of holes) {
      if (ringArea(h) >= MIN_HOLE_AREA) rings.push(simplifyRing(h, SIMPLIFY_TOLERANCE));
    }
    if (!rings[0]) continue;
    prepared.push({ area: ringArea(outer), rings: rings.filter(Boolean) });
  }
  prepared.sort((a, b) => b.area - a.area);
  const d = prepared.flatMap((p) => p.rings.map(ringToPath)).join('');
  totalPoints += prepared.reduce((n, p) => n + p.rings.reduce((m, r) => m + r.length, 0), 0);
  previewPaths[region] = d;

  const header = `/**
 * @file ${region}.ts
 * @description Silueta SVG aislada de ${region} (viewBox 0 0 360 150; x = lng + 180, y = 85 - lat).
 * GENERADO por scripts/generate-continents.mjs (Natural Earth 1:50m). No editar a mano.
 * @module data/continents/${region}
 */

`;
  writeFileSync(
    path.join(OUT_DIR, `${region}.ts`),
    `${header}export const ${NAMES[region]}_PATH_DATA =\n  '${d}';\n`
  );
  console.log(region, 'polígonos:', prepared.length, 'bytes d:', d.length);
}
console.log('puntos totales:', totalPoints);

if (WRITE_PREVIEW) {
  const colors = { europe: '#60a5fa', americas: '#22d3ee', asia: '#fb7185', africa: '#facc15', oceania: '#c084fc' };
  const body = Object.entries(previewPaths)
    .map(([r, d]) => `<path d="${d}" fill="${colors[r]}" fill-opacity=".55" stroke="${colors[r]}" stroke-width=".12"/>`)
    .join('');
  const previewPath = path.resolve(SCRIPT_DIR, '..', 'preview.svg');
  writeFileSync(previewPath, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 150" width="2160" height="900"><rect width="360" height="150" fill="#0d0f12"/>${body}</svg>`);
}
