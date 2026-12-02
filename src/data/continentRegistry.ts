/**
 * @file continentRegistry.ts
 * @description Registro (catálogo) tipado de continentes indexado por `RegionId`. Une metadatos
 * (`id`, `name`, `rgb`) con la geometría SVG aislada de cada continente. Ningún componente
 * debe conocer qué islas pertenecen a qué continente: eso vive únicamente aquí y en los paths.
 * @module data/continentRegistry
 */

import type { ContinentDefinition } from '@/types/map';
import { WORLD_VIEWBOX } from '@/utils/mapProjection';
import { LEGEND_REGIONS, REGIONS, type RegionId } from '@/utils/regions';
import { AFRICA_PATH_DATA } from '@/data/continents/africa';
import { AMERICAS_PATH_DATA } from '@/data/continents/americas';
import { ASIA_PATH_DATA } from '@/data/continents/asia';
import { EUROPE_PATH_DATA } from '@/data/continents/europe';
import { OCEANIA_PATH_DATA } from '@/data/continents/oceania';

function defineContinent(id: RegionId, pathData: string): ContinentDefinition {
  const { name, rgb } = REGIONS[id];
  return { id, name, rgb, viewBox: WORLD_VIEWBOX, pathData };
}

/** Continentes indexados por `RegionId`. */
export const CONTINENT_REGISTRY: Readonly<Record<RegionId, ContinentDefinition>> = {
  europe: defineContinent('europe', EUROPE_PATH_DATA),
  americas: defineContinent('americas', AMERICAS_PATH_DATA),
  asia: defineContinent('asia', ASIA_PATH_DATA),
  africa: defineContinent('africa', AFRICA_PATH_DATA),
  oceania: defineContinent('oceania', OCEANIA_PATH_DATA),
};

/** Continentes en el orden canónico de la interfaz. */
export const CONTINENT_LIST: ReadonlyArray<ContinentDefinition> = LEGEND_REGIONS.map(
  (region) => CONTINENT_REGISTRY[region.id]
);
