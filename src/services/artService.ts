/**
 * @file artService.ts
 * @description Módulo de servicio para comunicarse con la API del Art Institute of Chicago.
 * Implementa el patrón adaptador (Data Mapper) para transformar respuestas HTTP en entidades
 * limpias de nuestro dominio.
 *
 * Tanto el catálogo como el mapamundi consumen este único adaptador para compartir
 * exactamente las mismas reglas de fechas, filtrado por periodo y ordenación.
 */

import type { Artwork, ArtworkDetail, ArtworkPagination } from '../types/artwork';
import {
  MAX_PLAUSIBLE_YEAR,
  MIN_PLAUSIBLE_YEAR,
  isPlausibleYear,
  toYearPeriod,
  type YearBounds,
  type YearRange,
} from '../utils/yearRange';

// Ruta relativa que intercepta el proxy configurado en Vite (vite.config.ts).
// En local, Vite redirige esto a https://api.artic.edu sin exponer cabeceras que causen CORS.
const BASE_URL = '/api-artic/api/v1/artworks';

/** La API no permite paginar más allá de 10.000 resultados (from + size). */
const MAX_RESULT_WINDOW = 10000;

/** Campos de texto en los que se busca el término introducido por el usuario. */
const SEARCH_FIELDS = [
  'title',
  'artist_title',
  'artist_display',
  'style_title',
  'classification_title',
  'term_titles',
];

/** Se optimiza el payload solicitando únicamente los campos necesarios. */
const ARTWORK_FIELDS = [
  'id',
  'title',
  'artist_title',
  'date_display',
  'date_start',
  'date_end',
  'medium_display',
  'place_of_origin',
  'image_id',
];

/** Criterios de ordenación disponibles en el catálogo y en el detalle del mapa. */
export type CatalogSort = 'relevance' | 'date-asc' | 'date-desc';

/**
 * Tipado de la respuesta cruda de la API del museo.
 * Declaramos solo las propiedades que nos interesan para tener tipado estricto sin usar `any`.
 */
interface ArticItem {
  id: number;
  title?: string | null;
  artist_title?: string | null;
  date_display?: string | null;
  date_start?: number | null;
  date_end?: number | null;
  medium_display?: string | null;
  place_of_origin?: string | null;
  image_id?: string | null;
}

interface ArticBucket {
  key: string;
  doc_count: number;
}

interface ArticApiResponse {
  pagination?: {
    total: number;
    total_pages: number;
    current_page: number;
  };
  data: ArticItem[];
  aggregations?: {
    places?: {
      buckets: ArticBucket[];
    };
  };
}

type EsClause = Record<string, unknown>;

interface SearchParams {
  query: EsClause;
  sort?: EsClause[];
  page?: number;
  limit?: number;
  size?: number;
  fields?: string[];
  aggs?: EsClause;
}

export interface CatalogRequest {
  /** Texto de búsqueda (vacío = todo el catálogo). */
  search: string;
  page: number;
  limit: number;
  /** Rango de años a aplicar, o null si el filtro está inactivo. */
  yearRange: YearRange | null;
  sort: CatalogSort;
  /** Claves exactas de `place_of_origin.keyword` para filtrar un origen del mapa. */
  originKeys?: ReadonlyArray<string>;
}

export interface CatalogPage {
  artworks: Artwork[];
  pagination: ArtworkPagination;
}

export interface OriginBucket {
  key: string;
  count: number;
}

export interface OriginAggregationResult {
  buckets: OriginBucket[];
  /** Total de obras en la API dentro del periodo (con o sin origen conocido). */
  totalInRange: number;
}

/**
 * Construye la URL pública de la imagen a través del CDN de wsrv.nl.
 */
function buildImageUrl(imageId: string | null | undefined): string | null {
  if (!imageId) return null;

  const iiifPath = `/iiif/2/${imageId}/full/843,/0/default.jpg`;

  if (import.meta.env.DEV) {
    return `/iiif-artic${iiifPath}`;
  }

  return `https://wsrv.nl/?url=${encodeURIComponent(`https://www.artic.edu${iiifPath}`)}`;
}

/**
 * Transforma un elemento de la API de Chicago a la entidad Artwork de nuestro dominio.
 */
function mapToArtwork(item: ArticItem): Artwork {
  return {
    id: item.id,
    title: item.title ?? 'Obra sin título',
    artist: item.artist_title ?? 'Artista desconocido',
    date: item.date_display ?? 'Fecha no disponible',
    period: toYearPeriod(item.date_start, item.date_end),
    medium: item.medium_display ?? 'Técnica no especificada',
    origin: item.place_of_origin ?? undefined,
    imageUrl: buildImageUrl(item.image_id),
  };
}

/** Descarta obras con fechas ausentes o corruptas (p. ej. -1824528578 o 14400). */
const PLAUSIBLE_DATE_FILTERS: EsClause[] = [
  { range: { date_start: { gte: MIN_PLAUSIBLE_YEAR } } },
  { range: { date_end: { lte: MAX_PLAUSIBLE_YEAR } } },
];

function buildPeriodFilters(yearRange: YearRange | null): EsClause[] {
  if (!yearRange) return [];
  // Solapamiento: la obra se creó (al menos en parte) dentro del periodo seleccionado.
  return [
    { range: { date_end: { gte: yearRange.start } } },
    { range: { date_start: { lte: yearRange.end } } },
  ];
}

/**
 * Consulta base: obras con imagen que contienen todas las palabras buscadas.
 */
function buildQuery(search: string, extraFilters: EsClause[] = []): EsClause {
  const term = search.trim();
  const must: EsClause[] = term
    ? [{ multi_match: { query: term, fields: SEARCH_FIELDS, operator: 'and' } }]
    : [];

  return {
    bool: {
      must,
      filter: [{ exists: { field: 'image_id' } }, ...extraFilters],
    },
  };
}

function buildSort(sort: CatalogSort): EsClause[] | undefined {
  switch (sort) {
    case 'date-asc':
      return [{ date_start: 'asc' }, { date_end: 'asc' }, { id: 'asc' }];
    case 'date-desc':
      return [{ date_end: 'desc' }, { date_start: 'desc' }, { id: 'asc' }];
    default:
      return undefined;
  }
}

async function requestSearch(
  params: SearchParams,
  signal?: AbortSignal
): Promise<ArticApiResponse> {
  const url = `${BASE_URL}/search?params=${encodeURIComponent(JSON.stringify(params))}`;

  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new Error(`Error en la API de arte: ${response.status} ${response.statusText}`);
  }

  return (await response.json()) as ArticApiResponse;
}

/**
 * Obtiene una página de obras aplicando búsqueda, periodo, origen y ordenación.
 */
export async function fetchCatalog(
  { search, page, limit, yearRange, sort, originKeys }: CatalogRequest,
  signal?: AbortSignal
): Promise<CatalogPage> {
  const filters: EsClause[] = [];

  // Al ordenar por fecha se excluyen obras sin fecha fiable para que no aparezcan las primeras.
  if (sort !== 'relevance' || yearRange) {
    filters.push(...PLAUSIBLE_DATE_FILTERS);
  }

  filters.push(...buildPeriodFilters(yearRange));

  if (originKeys && originKeys.length > 0) {
    filters.push({ terms: { 'place_of_origin.keyword': originKeys } });
  }

  const payload = await requestSearch(
    {
      query: buildQuery(search, filters),
      sort: buildSort(sort),
      page,
      limit,
      fields: ARTWORK_FIELDS,
    },
    signal
  );

  const total = payload.pagination?.total ?? payload.data.length;
  const apiPages = payload.pagination?.total_pages ?? 1;
  const totalPages = Math.max(1, Math.min(apiPages, Math.floor(MAX_RESULT_WINDOW / limit)));

  return {
    artworks: payload.data.map(mapToArtwork),
    pagination: { page, limit, total, totalPages },
  };
}

/**
 * Agrega en servidor el recuento de obras por `place_of_origin` para el periodo dado.
 * Permite poblar el mapamundi con las ~120.000 obras del museo en una única petición ligera.
 */
export async function fetchOriginCounts(
  yearRange: YearRange | null,
  signal?: AbortSignal
): Promise<OriginAggregationResult> {
  const filters: EsClause[] = [{ exists: { field: 'place_of_origin' } }];

  if (yearRange) {
    filters.push(...PLAUSIBLE_DATE_FILTERS, ...buildPeriodFilters(yearRange));
  }

  const payload = await requestSearch(
    {
      query: buildQuery('', filters),
      size: 0,
      aggs: {
        places: {
          terms: { field: 'place_of_origin.keyword', size: 250 },
        },
      },
    },
    signal
  );

  const rawBuckets = payload.aggregations?.places?.buckets ?? [];

  return {
    buckets: rawBuckets.map((bucket) => ({ key: bucket.key, count: bucket.doc_count })),
    totalInRange: payload.pagination?.total ?? 0,
  };
}

/**
 * Calcula los límites reales del filtro para una búsqueda: el año inicial de la
 * obra más antigua y el año final de la más reciente de TODO el resultado.
 * @returns Límites o null si ninguna obra tiene fechas fiables.
 */
export async function fetchCatalogYearBounds(
  search: string,
  signal?: AbortSignal
): Promise<YearBounds | null> {
  const query = buildQuery(search, PLAUSIBLE_DATE_FILTERS);
  const fields = ['id', 'date_start', 'date_end'];

  const [oldest, newest] = await Promise.all([
    requestSearch({ query, sort: [{ date_start: 'asc' }], limit: 1, fields }, signal),
    requestSearch({ query, sort: [{ date_end: 'desc' }], limit: 1, fields }, signal),
  ]);

  const min = oldest.data[0]?.date_start;
  const max = newest.data[0]?.date_end;

  if (!isPlausibleYear(min) || !isPlausibleYear(max)) return null;

  return { min, max: Math.max(min, max) };
}

const DETAIL_FIELDS = [
  ...ARTWORK_FIELDS,
  'artist_display',
  'dimensions',
  'classification_title',
  'style_title',
  'department_title',
  'credit_line',
  'main_reference_number',
  'gallery_title',
  'is_public_domain',
  'description',
  'short_description',
];

interface ArticDetailItem extends ArticItem {
  artist_display?: string | null;
  dimensions?: string | null;
  classification_title?: string | null;
  style_title?: string | null;
  department_title?: string | null;
  credit_line?: string | null;
  main_reference_number?: string | null;
  gallery_title?: string | null;
  is_public_domain?: boolean;
  description?: string | null;
  short_description?: string | null;
}

interface ArticDetailResponse {
  data: ArticDetailItem;
}

const detailCache = new Map<string, ArtworkDetail>();

/** Limpia etiquetas HTML que devuelve la API en `description` (p. ej. `<p>`, `<em>`). */
function stripHtmlTags(raw: string | null | undefined): string | undefined {
  if (!raw) return undefined;
  const doc = new DOMParser().parseFromString(raw, 'text/html');
  const cleaned = doc.body.textContent?.replace(/\s+/g, ' ').trim();
  return cleaned || undefined;
}

function mapToArtworkDetail(item: ArticDetailItem): ArtworkDetail {
  const base = mapToArtwork(item);
  return {
    ...base,
    artistDisplay: item.artist_display ?? undefined,
    dimensions: item.dimensions ?? undefined,
    classification: item.classification_title ?? undefined,
    style: item.style_title ?? undefined,
    department: item.department_title ?? undefined,
    creditLine: item.credit_line ?? undefined,
    referenceNumber: item.main_reference_number ?? undefined,
    galleryTitle: item.gallery_title ?? null,
    isPublicDomain: Boolean(item.is_public_domain),
    description: stripHtmlTags(item.description) ?? stripHtmlTags(item.short_description),
    museumUrl: `https://www.artic.edu/artworks/${item.id}`,
  };
}

/**
 * Obtiene la ficha completa de una obra por su ID, con caché en memoria.
 */
export async function fetchArtworkDetail(
  id: string | number,
  signal?: AbortSignal
): Promise<ArtworkDetail> {
  const cacheKey = String(id);
  const cached = detailCache.get(cacheKey);
  if (cached) return cached;

  const url = `${BASE_URL}/${encodeURIComponent(cacheKey)}?fields=${DETAIL_FIELDS.join(',')}`;
  const response = await fetch(url, { signal });

  if (!response.ok) {
    throw new Error(`No se pudo cargar el detalle de la obra (${response.status})`);
  }

  const payload = (await response.json()) as ArticDetailResponse;
  const detail = mapToArtworkDetail(payload.data);
  detailCache.set(cacheKey, detail);
  return detail;
}
