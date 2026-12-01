/**
 * @file regions.ts
 * @description Registro centralizado de regiones geográficas y su paleta cromática.
 * Garantiza que la leyenda del mapa, los nodos y las tarjetas de detalle usen
 * exactamente los mismos colores y etiquetas.
 * @module utils/regions
 */

export type RegionId = 'europe' | 'americas' | 'asia' | 'africa' | 'oceania';

export interface RegionStyle {
  id: RegionId;
  name: string;
  rgb: [number, number, number];
}

export const REGIONS: Record<RegionId, RegionStyle> = {
  europe: { id: 'europe', name: 'Europa', rgb: [229, 169, 98] },
  americas: { id: 'americas', name: 'América', rgb: [56, 189, 248] },
  asia: { id: 'asia', name: 'Asia', rgb: [251, 113, 133] },
  africa: { id: 'africa', name: 'África', rgb: [52, 211, 153] },
  oceania: { id: 'oceania', name: 'Oceanía', rgb: [167, 139, 250] },
};

export const LEGEND_REGIONS: ReadonlyArray<RegionStyle> = [
  REGIONS.europe,
  REGIONS.americas,
  REGIONS.asia,
  REGIONS.africa,
  REGIONS.oceania,
];

/** Clasificación geográfica de respaldo a partir de coordenadas (lat, lng). */
export function inferRegionFromCoords(lat: number, lng: number): RegionId {
  if (lng < -30) return 'americas';
  if (lat >= 35 && lng >= -30 && lng <= 45) return 'europe';
  if (lat < 35 && lng >= -25 && lng <= 55) return 'africa';
  if (lat < -10 && lng > 105) return 'oceania';
  return 'asia';
}
