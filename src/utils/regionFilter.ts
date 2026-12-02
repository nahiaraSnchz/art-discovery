/**
 * @file regionFilter.ts
 * @description Selectores y transformaciones puras sobre los continentes activos y los
 * orígenes agregados. Es la lógica única de filtrado: la usan `MapView` (conteos y panel) y
 * el mapa (siluetas, clima y nodos) sin duplicarla.
 * @module utils/regionFilter
 */

import type { AggregatedOrigin } from '@/data/placeCoordinates';
import type { ActiveRegions } from '@/types/map';
import { REGION_IDS, type RegionId } from '@/utils/regions';

/** Conjunto con todos los continentes activos. */
export function createAllActiveRegions(): ActiveRegions {
  return new Set(REGION_IDS);
}

/** Conjunto sin ningún continente activo. */
export function createNoActiveRegions(): ActiveRegions {
  return new Set();
}

/** Devuelve un conjunto nuevo con `id` activado/desactivado. */
export function toggleRegion(active: ActiveRegions, id: RegionId): ActiveRegions {
  const next = new Set(active);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
}

export function areAllRegionsActive(active: ActiveRegions): boolean {
  return REGION_IDS.every((id) => active.has(id));
}

/** Clave estable (orden canónico) para cachés dependientes de la selección activa. */
export function getActiveRegionsKey(active: ActiveRegions): string {
  return REGION_IDS.filter((id) => active.has(id)).join('|');
}

/** Orígenes pertenecientes a continentes activos (conserva el orden de entrada). */
export function filterOriginsByRegions(
  origins: ReadonlyArray<AggregatedOrigin>,
  active: ActiveRegions
): AggregatedOrigin[] {
  return origins.filter((origin) => active.has(origin.region));
}

export interface OriginSummary {
  /** Obras asociadas a los orígenes dados. */
  mappedArtworks: number;
  /** Número de orígenes dados. */
  originCount: number;
}

/** Métricas coherentes con un conjunto (ya filtrado) de orígenes. */
export function summarizeOrigins(origins: ReadonlyArray<AggregatedOrigin>): OriginSummary {
  let mappedArtworks = 0;
  for (const origin of origins) mappedArtworks += origin.count;
  return { mappedArtworks, originCount: origins.length };
}

/** Obras por continente (sin filtrar), para mostrar el volumen en cada control. */
export function countArtworksByRegion(
  origins: ReadonlyArray<AggregatedOrigin>
): Record<RegionId, number> {
  const counts: Record<RegionId, number> = {
    europe: 0,
    americas: 0,
    asia: 0,
    africa: 0,
    oceania: 0,
  };
  for (const origin of origins) counts[origin.region] += origin.count;
  return counts;
}
