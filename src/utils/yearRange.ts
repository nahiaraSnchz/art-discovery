/**
 * @file yearRange.ts
 * @description Utilidades compartidas por el mapa y el catálogo para filtrar obras por periodo.
 * Ambas vistas usan exactamente la misma semántica:
 * - Cada obra tiene un periodo de creación `[start, end]` (en el mapa start === end).
 * - Los límites del filtro van desde el año inicial de la obra más antigua
 *   hasta el año final de la obra más reciente.
 * - Una obra pasa el filtro si su periodo se solapa con el rango seleccionado.
 * - Si el rango cubre todos los límites, el filtro está inactivo y se muestran
 *   también las obras sin fecha fiable.
 * @module utils/yearRange
 */

/** Límites (primer y último año) disponibles en el conjunto de obras. */
export interface YearBounds {
  min: number;
  max: number;
}

/** Rango seleccionado por el usuario en el filtro. */
export interface YearRange {
  start: number;
  end: number;
}

/** Periodo de creación de una obra (ambos años incluidos). */
export interface YearPeriod {
  start: number;
  end: number;
}

/** Fechas fuera de este intervalo se consideran erróneas (la API contiene valores corruptos). */
export const MIN_PLAUSIBLE_YEAR = -10000;
export const MAX_PLAUSIBLE_YEAR = new Date().getFullYear();

export function isPlausibleYear(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= MIN_PLAUSIBLE_YEAR &&
    value <= MAX_PLAUSIBLE_YEAR
  );
}

function normalizeBounds(bounds: YearBounds): YearBounds {
  const min = Number.isFinite(bounds.min) ? bounds.min : 0;
  const max = Number.isFinite(bounds.max) ? Math.max(bounds.max, min) : min;

  return { min, max };
}

/**
 * Extrae el año de un texto. Admite números puros (incluidos negativos = a. C.)
 * o el primer año de 4 cifras dentro de un texto como "c. 1885–90".
 */
export function extractYear(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number') return isPlausibleYear(value) ? value : null;

  const trimmed = value.trim();
  const numeric = /^-?\d{1,5}$/.test(trimmed) ? Number(trimmed) : null;
  if (numeric !== null) return isPlausibleYear(numeric) ? numeric : null;

  const match = trimmed.match(/\b([12]\d{3})\b/);
  if (!match) return null;

  const year = Number(match[1]);
  return isPlausibleYear(year) ? year : null;
}

/**
 * Construye un periodo válido a partir de un año inicial y final que pueden faltar
 * o ser erróneos. Devuelve null si no hay ninguna fecha fiable.
 */
export function toYearPeriod(
  start: number | null | undefined,
  end: number | null | undefined
): YearPeriod | null {
  const safeStart = isPlausibleYear(start) ? start : null;
  const safeEnd = isPlausibleYear(end) ? end : null;

  if (safeStart === null && safeEnd === null) return null;

  const first = safeStart ?? (safeEnd as number);
  const last = safeEnd ?? (safeStart as number);

  return { start: Math.min(first, last), end: Math.max(first, last) };
}

/** Calcula los límites reales: año inicial de la obra más antigua y final de la más reciente. */
export function getYearBoundsFromPeriods(
  periods: ReadonlyArray<YearPeriod | null>
): YearBounds | null {
  let min = Infinity;
  let max = -Infinity;

  for (const period of periods) {
    if (!period) continue;
    min = Math.min(min, period.start);
    max = Math.max(max, period.end);
  }

  return Number.isFinite(min) && Number.isFinite(max) ? { min, max } : null;
}

export function getFullYearRange(bounds: YearBounds): YearRange {
  const safeBounds = normalizeBounds(bounds);
  return { start: safeBounds.min, end: safeBounds.max };
}

export function normalizeYearRange(range: YearRange, bounds: YearBounds): YearRange {
  const safeBounds = normalizeBounds(bounds);
  const start = Number.isFinite(range.start) ? range.start : safeBounds.min;
  const end = Number.isFinite(range.end) ? range.end : safeBounds.max;
  const normalizedStart = Math.max(safeBounds.min, Math.min(start, safeBounds.max));
  const normalizedEnd = Math.max(safeBounds.min, Math.min(end, safeBounds.max));

  return {
    start: Math.min(normalizedStart, normalizedEnd),
    end: Math.max(normalizedStart, normalizedEnd),
  };
}

/** Indica si el rango abarca todos los límites (filtro inactivo). */
export function isFullYearRange(range: YearRange, bounds: YearBounds): boolean {
  return range.start <= bounds.min && range.end >= bounds.max;
}

/** Comprueba si una obra pasa el filtro de periodo (criterio de solapamiento). */
export function matchesYearRange(
  period: YearPeriod | null,
  range: YearRange,
  bounds: YearBounds
): boolean {
  if (isFullYearRange(range, bounds)) return true;
  if (!period) return false;

  return period.end >= range.start && period.start <= range.end;
}

/**
 * Adapta el rango seleccionado cuando cambian los límites (p. ej. nueva búsqueda):
 * - Si el filtro estaba inactivo, pasa a cubrir los nuevos límites completos.
 * - Si el rango anterior queda fuera de los nuevos límites, se restablece.
 * - En otro caso se conserva, recortado a los nuevos límites.
 */
export function reconcileYearRange(
  previousRange: YearRange | null,
  previousBounds: YearBounds | null,
  nextBounds: YearBounds
): YearRange {
  const fullRange = getFullYearRange(nextBounds);

  if (!previousRange || !previousBounds || isFullYearRange(previousRange, previousBounds)) {
    return fullRange;
  }

  if (previousRange.end < nextBounds.min || previousRange.start > nextBounds.max) {
    return fullRange;
  }

  return normalizeYearRange(previousRange, nextBounds);
}

/** Formatea un año para mostrarlo (los años negativos se muestran como "a. C."). */
export function formatYear(year: number): string {
  return year < 0 ? `${Math.abs(year)} a. C.` : String(year);
}
