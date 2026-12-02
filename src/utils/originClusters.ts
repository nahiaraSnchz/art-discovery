/**
 * @file originClusters.ts
 * @description Agrupación espacial adaptativa al zoom. Cuando la vista está alejada, fusiona
 * orígenes cercanos de la misma región que se solaparían en pantalla; al hacer zoom, los separa
 * progresivamente para revelar ciudades y regiones concretas. La proyección se inyecta
 * (`MapProjection`), de modo que los nodos comparten mapeo con siluetas y clima.
 * @module utils/originClusters
 */

import type { AggregatedOrigin } from '@/data/placeCoordinates';
import type { MapProjection } from '@/types/map';
import type { RegionId } from '@/utils/regions';

export interface OriginCluster {
  id: string;
  label: string;
  /** Región única del nodo: solo se fusionan orígenes de la misma región. */
  region: RegionId;
  count: number;
  rawKeys: string[];
  /** Número de orígenes canónicos agrupados en este nodo. */
  originCount: number;
  /** Coordenadas del centro en el espacio lógico del mapa (zoom = 1). */
  x: number;
  y: number;
}

/**
 * Distancia mínima en píxeles de pantalla entre dos nodos antes de fusionarlos.
 * Con 11 px se mantienen separados los países europeos a zoom 1x mientras se
 * fusionan ciudades/subregiones muy próximas hasta que el usuario hace zoom.
 */
const MERGE_DISTANCE_PX = 11;

/**
 * Agrupa orígenes por proximidad. Un nodo nunca mezcla regiones distintas, así que
 * desactivar un continente no puede dejar nodos "huérfanos" ni obras de otra región.
 */
export function clusterOriginsByZoom(
  origins: ReadonlyArray<AggregatedOrigin>,
  projection: MapProjection,
  zoom: number
): OriginCluster[] {
  const worldThreshold = MERGE_DISTANCE_PX / Math.max(zoom, 1);
  const thresholdSq = worldThreshold * worldThreshold;
  const clusters: Array<OriginCluster & { primaryLabel: string }> = [];

  // `origins` ya viene ordenado por `count` descendente: el nodo mayor actúa de ancla.
  for (const origin of origins) {
    const { x, y } = projection.project(origin.lat, origin.lng);

    const target = clusters.find((cluster) => {
      if (cluster.region !== origin.region) return false;
      const dx = cluster.x - x;
      const dy = cluster.y - y;
      return dx * dx + dy * dy <= thresholdSq;
    });

    if (target) {
      target.count += origin.count;
      target.originCount += 1;
      target.rawKeys.push(...origin.rawKeys);
      target.label = `${target.primaryLabel} (+${target.originCount - 1})`;
    } else {
      clusters.push({
        id: origin.id,
        label: origin.label,
        primaryLabel: origin.label,
        region: origin.region,
        count: origin.count,
        rawKeys: [...origin.rawKeys],
        originCount: 1,
        x,
        y,
      });
    }
  }

  return clusters;
}

/** Radio visual del núcleo de un nodo según su volumen de obras (escala logarítmica). */
export function getClusterRadius(count: number, zoom: number): number {
  const sizeScale = Math.pow(Math.max(zoom, 1), 0.65);
  const base = 3.2 + Math.log10(Math.max(count, 1)) * 2.1;
  return base / sizeScale;
}
