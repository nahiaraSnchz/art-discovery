/**
 * @file continentGeometry.ts
 * @description Convierte las definiciones SVG de continentes en `Path2D` de lienzo y construye
 * máscaras de recorte para el conjunto de continentes activos. Solo depende de la proyección:
 * al reutilizar `viewBoxMatrix`, las costas coinciden con nodos y rejilla climática.
 * @module utils/continentGeometry
 */

import { CONTINENT_REGISTRY } from '@/data/continentRegistry';
import type { ActiveRegions, ContinentDefinition, MapProjection } from '@/types/map';
import { getActiveRegionsKey } from '@/utils/regionFilter';
import type { RegionId } from '@/utils/regions';

/** `Path2D` en coordenadas del viewBox (independiente del tamaño del lienzo). */
const viewBoxPathCache = new WeakMap<ContinentDefinition, Path2D>();

/** Devuelve (y cachea) el `Path2D` de un continente en el espacio del viewBox. */
export function getViewBoxPath(continent: ContinentDefinition): Path2D {
  let path = viewBoxPathCache.get(continent);
  if (!path) {
    path = new Path2D(continent.pathData);
    viewBoxPathCache.set(continent, path);
  }
  return path;
}

export interface ContinentGeometry {
  /** Silueta de un continente en coordenadas de lienzo. */
  getPath(id: RegionId): Path2D;
  /** Unión de las siluetas de los continentes activos (vacía si no hay ninguno). */
  getMask(active: ActiveRegions): Path2D;
}

/** Crea la geometría de lienzo para una proyección concreta, con caché por continente y máscara. */
export function createContinentGeometry(projection: MapProjection): ContinentGeometry {
  const paths = new Map<RegionId, Path2D>();
  const masks = new Map<string, Path2D>();

  const getPath = (id: RegionId): Path2D => {
    let path = paths.get(id);
    if (!path) {
      path = new Path2D();
      path.addPath(getViewBoxPath(CONTINENT_REGISTRY[id]), projection.viewBoxMatrix);
      paths.set(id, path);
    }
    return path;
  };

  const getMask = (active: ActiveRegions): Path2D => {
    const key = getActiveRegionsKey(active);
    let mask = masks.get(key);
    if (!mask) {
      mask = new Path2D();
      for (const id of active) mask.addPath(getPath(id));
      masks.set(key, mask);
    }
    return mask;
  };

  return { getPath, getMask };
}
