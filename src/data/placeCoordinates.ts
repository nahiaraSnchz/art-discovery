/**
 * @file placeCoordinates.ts
 * @description Diccionario geográfico que traduce los valores `place_of_origin.keyword`
 * de la API del Art Institute of Chicago a coordenadas (lat, lng), región y etiqueta.
 *
 * La API no expone coordenadas de origen de las obras (solo coordenadas internas de
 * las salas del museo en ~400 piezas). Este registro permite proyectar los agregados
 * reales de las ~120.000 obras de forma determinista y sin geocodificación externa.
 * @module data/placeCoordinates
 */

import type { OriginBucket } from '@/services/artService';
import type { RegionId } from '@/utils/regions';

export interface CanonicalPlace {
  id: string;
  label: string;
  lat: number;
  lng: number;
  region: RegionId;
}

export interface AggregatedOrigin extends CanonicalPlace {
  /** Total real de obras en la API para este origen en el periodo activo. */
  count: number;
  /** Claves exactas de `place_of_origin.keyword` agrupadas en este nodo. */
  rawKeys: string[];
}

type PlaceTuple = [id: string, label: string, lat: number, lng: number, region: RegionId];

/**
 * Definición compacta de lugares canónicos. Varios alias de la API (p. ej. "holland"
 * y "netherlands", o "england" / "united kingdom" / "great britain") comparten el mismo
 * `id` para sumar sus obras en un único nodo sin perder ninguna clave al filtrar.
 */
const PLACES: Record<string, PlaceTuple> = {
  // --- América del Norte ---
  'united states': ['us', 'Estados Unidos', 39.8, -98.6, 'americas'],
  chicago: ['chicago', 'Chicago', 41.88, -87.63, 'americas'],
  illinois: ['chicago', 'Chicago', 41.88, -87.63, 'americas'],
  'highland park': ['chicago', 'Chicago', 41.88, -87.63, 'americas'],
  'lake forest': ['chicago', 'Chicago', 41.88, -87.63, 'americas'],
  winnetka: ['chicago', 'Chicago', 41.88, -87.63, 'americas'],
  'cannon drive, 2430 north': ['chicago', 'Chicago', 41.88, -87.63, 'americas'],
  'new york city': ['nyc', 'Nueva York', 40.71, -74.01, 'americas'],
  'new york': ['nyc', 'Nueva York', 40.71, -74.01, 'americas'],
  brooklyn: ['nyc', 'Nueva York', 40.71, -74.01, 'americas'],
  ithaca: ['ithaca', 'Estado de Nueva York', 42.44, -76.5, 'americas'],
  corning: ['ithaca', 'Estado de Nueva York', 42.44, -76.5, 'americas'],
  boston: ['boston', 'Boston y Nueva Inglaterra', 42.36, -71.06, 'americas'],
  massachusetts: ['boston', 'Boston y Nueva Inglaterra', 42.36, -71.06, 'americas'],
  'new england': ['boston', 'Boston y Nueva Inglaterra', 42.36, -71.06, 'americas'],
  salem: ['boston', 'Boston y Nueva Inglaterra', 42.36, -71.06, 'americas'],
  sandwich: ['boston', 'Boston y Nueva Inglaterra', 42.36, -71.06, 'americas'],
  connecticut: ['boston', 'Boston y Nueva Inglaterra', 42.36, -71.06, 'americas'],
  'new hampshire': ['boston', 'Boston y Nueva Inglaterra', 42.36, -71.06, 'americas'],
  bennington: ['boston', 'Boston y Nueva Inglaterra', 42.36, -71.06, 'americas'],
  providence: ['boston', 'Boston y Nueva Inglaterra', 42.36, -71.06, 'americas'],
  philadelphia: ['philadelphia', 'Filadelfia y Pensilvania', 39.95, -75.17, 'americas'],
  pennsylvania: ['philadelphia', 'Filadelfia y Pensilvania', 39.95, -75.17, 'americas'],
  pittsburgh: ['pittsburgh', 'Pittsburgh', 40.44, -80.0, 'americas'],
  baltimore: ['baltimore', 'Baltimore', 39.29, -76.61, 'americas'],
  'new jersey': ['philadelphia', 'Filadelfia y Pensilvania', 39.95, -75.17, 'americas'],
  michigan: ['michigan', 'Míchigan', 42.33, -83.05, 'americas'],
  ohio: ['ohio', 'Ohio', 39.96, -82.99, 'americas'],
  wisconsin: ['milwaukee', 'Wisconsin', 43.04, -87.91, 'americas'],
  milwaukee: ['milwaukee', 'Wisconsin', 43.04, -87.91, 'americas'],
  indiana: ['indiana', 'Indiana', 39.77, -86.16, 'americas'],
  midwest: ['us', 'Estados Unidos', 39.8, -98.6, 'americas'],
  tulsa: ['tulsa', 'Oklahoma', 36.15, -95.99, 'americas'],
  norman: ['tulsa', 'Oklahoma', 36.15, -95.99, 'americas'],
  florida: ['florida', 'Florida', 27.99, -81.76, 'americas'],
  arizona: ['southwest-us', 'Suroeste de EE. UU.', 34.5, -110.5, 'americas'],
  'new mexico': ['southwest-us', 'Suroeste de EE. UU.', 34.5, -110.5, 'americas'],
  'navajo nation, arizona, new mexico, & utah': [
    'southwest-us',
    'Suroeste de EE. UU.',
    34.5,
    -110.5,
    'americas',
  ],
  southwest: ['southwest-us', 'Suroeste de EE. UU.', 34.5, -110.5, 'americas'],
  california: ['california', 'California', 36.78, -119.42, 'americas'],
  'san francisco': ['sf', 'San Francisco', 37.77, -122.42, 'americas'],
  'los angeles': ['la', 'Los Ángeles', 34.05, -118.24, 'americas'],
  riverside: ['la', 'Los Ángeles', 34.05, -118.24, 'americas'],
  corona: ['la', 'Los Ángeles', 34.05, -118.24, 'americas'],
  canada: ['canada', 'Canadá', 56.13, -106.35, 'americas'],

  // --- América Latina y Caribe ---
  mexico: ['mexico', 'México', 23.63, -102.55, 'americas'],
  'colima state': ['colima', 'Colima (México)', 19.24, -103.72, 'americas'],
  'nayarit state': ['nayarit', 'Nayarit (México)', 21.75, -104.85, 'americas'],
  guatemala: ['guatemala', 'Guatemala', 15.78, -90.23, 'americas'],
  'guna yala': ['panama', 'Panamá', 9.25, -78.15, 'americas'],
  cuba: ['cuba', 'Cuba', 21.52, -77.78, 'americas'],
  'puerto rico': ['puerto-rico', 'Puerto Rico', 18.22, -66.59, 'americas'],
  colombia: ['colombia', 'Colombia', 4.57, -74.3, 'americas'],
  venezuela: ['venezuela', 'Venezuela', 6.42, -66.59, 'americas'],
  ecuador: ['ecuador', 'Ecuador', -1.83, -78.18, 'americas'],
  peru: ['peru', 'Perú', -9.19, -75.02, 'americas'],
  'peruvian north coast': ['peru-north', 'Costa norte de Perú', -7.2, -79.4, 'americas'],
  'moche valley': ['peru-north', 'Costa norte de Perú', -7.2, -79.4, 'americas'],
  'peruvian south coast': ['peru-south', 'Costa sur de Perú', -14.7, -75.1, 'americas'],
  'nazca valley': ['peru-south', 'Costa sur de Perú', -14.7, -75.1, 'americas'],
  'southern peru': ['peru-south', 'Costa sur de Perú', -14.7, -75.1, 'americas'],
  bolivia: ['bolivia', 'Bolivia', -16.29, -63.59, 'americas'],
  brazil: ['brazil', 'Brasil', -14.24, -51.93, 'americas'],
  chile: ['chile', 'Chile', -35.68, -71.54, 'americas'],
  argentina: ['argentina', 'Argentina', -38.42, -63.62, 'americas'],
  uruguay: ['uruguay', 'Uruguay', -32.52, -55.77, 'americas'],

  // --- Europa ---
  france: ['france', 'Francia', 46.6, 2.21, 'europe'],
  paris: ['paris', 'París', 48.86, 2.35, 'europe'],
  clichy: ['paris', 'París', 48.86, 2.35, 'europe'],
  sevres: ['paris', 'París', 48.86, 2.35, 'europe'],
  'jouy-en-josas': ['paris', 'París', 48.86, 2.35, 'europe'],
  lyon: ['lyon', 'Lyon', 45.76, 4.84, 'europe'],
  nantes: ['nantes', 'Nantes', 47.22, -1.55, 'europe'],
  rouen: ['rouen', 'Ruán', 49.44, 1.1, 'europe'],
  libourne: ['libourne', 'Burdeos y Libourne', 44.91, -0.24, 'europe'],
  luneville: ['lorraine', 'Lorena (Francia)', 48.6, 6.5, 'europe'],
  baccarat: ['lorraine', 'Lorena (Francia)', 48.6, 6.5, 'europe'],
  'saint-louis-les-bitche': ['lorraine', 'Lorena (Francia)', 48.6, 6.5, 'europe'],
  england: ['uk', 'Reino Unido', 52.5, -1.5, 'europe'],
  'united kingdom': ['uk', 'Reino Unido', 52.5, -1.5, 'europe'],
  'great britain': ['uk', 'Reino Unido', 52.5, -1.5, 'europe'],
  london: ['london', 'Londres', 51.51, -0.13, 'europe'],
  chelsea: ['london', 'Londres', 51.51, -0.13, 'europe'],
  spitalfields: ['london', 'Londres', 51.51, -0.13, 'europe'],
  staffordshire: ['midlands', 'Midlands (Inglaterra)', 52.8, -2.1, 'europe'],
  burslem: ['midlands', 'Midlands (Inglaterra)', 52.8, -2.1, 'europe'],
  birmingham: ['midlands', 'Midlands (Inglaterra)', 52.8, -2.1, 'europe'],
  worcester: ['midlands', 'Midlands (Inglaterra)', 52.8, -2.1, 'europe'],
  bristol: ['bristol', 'Bristol', 51.45, -2.59, 'europe'],
  bow: ['london', 'Londres', 51.51, -0.13, 'europe'],
  scotland: ['scotland', 'Escocia', 56.49, -4.2, 'europe'],
  ireland: ['ireland', 'Irlanda', 53.14, -7.69, 'europe'],
  italy: ['italy', 'Italia', 42.83, 12.83, 'europe'],
  'roman empire': ['rome', 'Roma', 41.9, 12.5, 'europe'],
  rome: ['rome', 'Roma', 41.9, 12.5, 'europe'],
  etruria: ['rome', 'Roma', 41.9, 12.5, 'europe'],
  florence: ['florence', 'Florencia', 43.77, 11.25, 'europe'],
  venice: ['venice', 'Venecia', 45.44, 12.32, 'europe'],
  'venezia province': ['venice', 'Venecia', 45.44, 12.32, 'europe'],
  milan: ['milan', 'Milán y norte de Italia', 45.46, 9.19, 'europe'],
  'northern italy': ['milan', 'Milán y norte de Italia', 45.46, 9.19, 'europe'],
  germany: ['germany', 'Alemania', 51.17, 10.45, 'europe'],
  berlin: ['berlin', 'Berlín', 52.52, 13.4, 'europe'],
  munich: ['munich', 'Múnich', 48.14, 11.58, 'europe'],
  augsburg: ['munich', 'Múnich y Baviera', 48.37, 10.9, 'europe'],
  nuremberg: ['nuremberg', 'Núremberg', 49.45, 11.08, 'europe'],
  'southern germany': ['munich', 'Múnich y Baviera', 48.37, 10.9, 'europe'],
  meissen: ['saxony', 'Sajonia (Dresde / Meissen)', 51.1, 13.6, 'europe'],
  dresden: ['saxony', 'Sajonia (Dresde / Meissen)', 51.1, 13.6, 'europe'],
  saxony: ['saxony', 'Sajonia (Dresde / Meissen)', 51.1, 13.6, 'europe'],
  'frankfurt am main': ['frankfurt', 'Fráncfort', 50.11, 8.68, 'europe'],
  trier: ['trier', 'Tréveris', 49.75, 6.64, 'europe'],
  schleswig: ['schleswig', 'Schleswig', 54.52, 9.57, 'europe'],
  netherlands: ['netherlands', 'Países Bajos', 52.13, 5.29, 'europe'],
  holland: ['netherlands', 'Países Bajos', 52.13, 5.29, 'europe'],
  delft: ['delft', 'Delft', 52.01, 4.36, 'europe'],
  flanders: ['belgium', 'Bélgica y Flandes', 50.85, 4.35, 'europe'],
  belgium: ['belgium', 'Bélgica y Flandes', 50.85, 4.35, 'europe'],
  brussels: ['belgium', 'Bélgica y Flandes', 50.85, 4.35, 'europe'],
  spain: ['spain', 'España', 40.46, -3.75, 'europe'],
  portugal: ['portugal', 'Portugal', 39.4, -8.22, 'europe'],
  switzerland: ['switzerland', 'Suiza', 46.82, 8.23, 'europe'],
  austria: ['austria', 'Austria', 47.52, 14.55, 'europe'],
  vienna: ['vienna', 'Viena', 48.21, 16.37, 'europe'],
  'czech republic': ['czechia', 'Chequia y Bohemia', 49.82, 15.47, 'europe'],
  bohemia: ['czechia', 'Chequia y Bohemia', 49.82, 15.47, 'europe'],
  prague: ['czechia', 'Chequia y Bohemia', 50.08, 14.44, 'europe'],
  czechoslovakia: ['czechia', 'Chequia y Bohemia', 49.82, 15.47, 'europe'],
  poland: ['poland', 'Polonia', 51.92, 19.15, 'europe'],
  hungary: ['hungary', 'Hungría', 47.16, 19.5, 'europe'],
  romania: ['romania', 'Rumanía', 45.94, 24.97, 'europe'],
  'serbia and montenegro': ['serbia', 'Serbia', 44.02, 21.01, 'europe'],
  greece: ['greece', 'Grecia', 39.07, 21.82, 'europe'],
  'ancient greece': ['greece', 'Grecia', 39.07, 21.82, 'europe'],
  athens: ['athens', 'Atenas', 37.98, 23.73, 'europe'],
  thessalia: ['greece', 'Grecia', 39.07, 21.82, 'europe'],
  'byzantine empire': ['istanbul', 'Estambul / Bizancio', 41.01, 28.98, 'europe'],
  sweden: ['sweden', 'Suecia', 60.13, 18.64, 'europe'],
  orrefors: ['sweden', 'Suecia', 60.13, 18.64, 'europe'],
  norway: ['norway', 'Noruega', 60.47, 8.47, 'europe'],
  denmark: ['denmark', 'Dinamarca', 56.26, 9.5, 'europe'],
  finland: ['finland', 'Finlandia', 61.92, 25.75, 'europe'],
  latvia: ['latvia', 'Letonia', 56.88, 24.6, 'europe'],
  ukraine: ['ukraine', 'Ucrania', 48.38, 31.17, 'europe'],
  russia: ['russia', 'Rusia', 55.76, 37.62, 'europe'],
  'soviet union': ['russia', 'Rusia', 55.76, 37.62, 'europe'],
  moscow: ['russia', 'Rusia', 55.76, 37.62, 'europe'],
  'saint petersburg': ['spb', 'San Petersburgo', 59.93, 30.34, 'europe'],
  europe: ['europe-general', 'Europa (general)', 48.5, 11.0, 'europe'],
  'eastern europe': ['eastern-europe', 'Europa del Este', 50.0, 23.0, 'europe'],
  'northern europe': ['netherlands', 'Países Bajos', 52.13, 5.29, 'europe'],
  'mediterranean region': ['italy', 'Mediterráneo', 40.0, 15.0, 'europe'],
  'eastern mediterranean region': ['greece', 'Mediterráneo oriental', 36.5, 28.0, 'europe'],
  'ancient mediterranean': ['italy', 'Mediterráneo', 40.0, 15.0, 'europe'],

  // --- Asia y Oriente Próximo ---
  japan: ['japan', 'Japón', 36.2, 138.25, 'asia'],
  china: ['china', 'China', 35.86, 104.2, 'asia'],
  jingdezhen: ['jingdezhen', 'Jingdezhen (China)', 29.27, 117.18, 'asia'],
  tibet: ['tibet', 'Tíbet', 31.69, 88.09, 'asia'],
  korea: ['korea', 'Corea', 36.5, 127.8, 'asia'],
  india: ['india', 'India', 20.59, 78.96, 'asia'],
  rajasthan: ['rajasthan', 'Rajastán (India)', 27.02, 74.22, 'asia'],
  'madhya pradesh': ['india', 'India', 22.97, 78.66, 'asia'],
  'uttar pradesh': ['india', 'India', 26.85, 80.95, 'asia'],
  nepal: ['nepal', 'Nepal', 28.39, 84.12, 'asia'],
  pakistan: ['pakistan', 'Pakistán', 30.38, 69.35, 'asia'],
  gandhara: ['pakistan', 'Gandhara (Pakistán)', 34.0, 72.0, 'asia'],
  iran: ['iran', 'Irán / Persia', 32.43, 53.69, 'asia'],
  persia: ['iran', 'Irán / Persia', 32.43, 53.69, 'asia'],
  turkey: ['turkey', 'Turquía', 38.96, 35.24, 'asia'],
  istanbul: ['istanbul', 'Estambul / Bizancio', 41.01, 28.98, 'europe'],
  smyrna: ['turkey', 'Turquía', 38.42, 27.14, 'asia'],
  syria: ['syria', 'Siria', 34.8, 38.99, 'asia'],
  israel: ['israel', 'Israel', 31.05, 34.85, 'asia'],
  uzbekistan: ['uzbekistan', 'Uzbekistán', 41.38, 64.59, 'asia'],
  vietnam: ['vietnam', 'Vietnam', 14.06, 108.28, 'asia'],
  thailand: ['thailand', 'Tailandia', 15.87, 100.99, 'asia'],
  cambodia: ['cambodia', 'Camboya', 12.57, 104.99, 'asia'],
  myanmar: ['myanmar', 'Myanmar', 21.92, 95.96, 'asia'],
  indonesia: ['indonesia', 'Indonesia', -2.5, 113.0, 'asia'],
  java: ['java', 'Java (Indonesia)', -7.61, 110.71, 'asia'],
  'central java': ['java', 'Java (Indonesia)', -7.61, 110.71, 'asia'],
  sumatra: ['sumatra', 'Sumatra (Indonesia)', -0.59, 101.34, 'asia'],
  philippines: ['philippines', 'Filipinas', 12.88, 121.77, 'asia'],
  'southeast asia': ['thailand', 'Sudeste Asiático', 14.0, 102.0, 'asia'],

  // --- África ---
  egypt: ['egypt', 'Egipto', 26.82, 30.8, 'africa'],
  'old cairo': ['egypt', 'Egipto', 26.82, 30.8, 'africa'],
  morocco: ['morocco', 'Marruecos', 31.79, -7.09, 'africa'],
  mali: ['mali', 'Malí', 17.57, -3.99, 'africa'],
  "cote d'ivoire": ['cote-divoire', 'Costa de Marfil', 7.54, -5.55, 'africa'],
  'burkina faso': ['burkina-faso', 'Burkina Faso', 12.24, -1.56, 'africa'],
  ghana: ['ghana', 'Ghana', 7.95, -1.02, 'africa'],
  nigeria: ['nigeria', 'Nigeria', 9.08, 8.68, 'africa'],
  cameroon: ['cameroon', 'Camerún', 7.37, 12.35, 'africa'],
  'democratic republic of the congo': ['drc', 'R. D. del Congo', -4.04, 21.76, 'africa'],
  kenya: ['kenya', 'Kenia', -0.02, 37.91, 'africa'],
  'south africa': ['south-africa', 'Sudáfrica', -30.56, 22.94, 'africa'],

  // --- Oceanía ---
  australia: ['australia', 'Australia', -25.27, 133.78, 'oceania'],
  'new zealand': ['new-zealand', 'Nueva Zelanda', -40.9, 174.89, 'oceania'],
  'papua new guinea': ['png', 'Papúa Nueva Guinea', -6.31, 143.96, 'oceania'],
  fiji: ['fiji', 'Fiyi', -17.71, 178.07, 'oceania'],
};

/** Resuelve una clave `place_of_origin.keyword` a su lugar canónico, o null si no está mapeada. */
export function resolveCanonicalPlace(rawKey: string): CanonicalPlace | null {
  const entry = PLACES[rawKey.trim().toLowerCase()];
  if (!entry) return null;

  const [id, label, lat, lng, region] = entry;
  return { id, label, lat, lng, region };
}

/**
 * Agrupa los buckets devueltos por la API según su lugar canónico, sumando recuentos
 * y conservando todas las claves originales para poder consultarlas al hacer clic.
 */
export function aggregateOriginBuckets(buckets: ReadonlyArray<OriginBucket>): {
  origins: AggregatedOrigin[];
  mappedArtworks: number;
} {
  const byId = new Map<string, AggregatedOrigin>();
  let mappedArtworks = 0;

  for (const bucket of buckets) {
    if (bucket.count <= 0) continue;
    const place = resolveCanonicalPlace(bucket.key);
    if (!place) continue;

    mappedArtworks += bucket.count;
    const existing = byId.get(place.id);
    if (existing) {
      existing.count += bucket.count;
      existing.rawKeys.push(bucket.key);
    } else {
      byId.set(place.id, {
        ...place,
        count: bucket.count,
        rawKeys: [bucket.key],
      });
    }
  }

  const origins = [...byId.values()].sort((a, b) => b.count - a.count);
  return { origins, mappedArtworks };
}
