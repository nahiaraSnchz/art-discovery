/**
 * @file originClusters.ts
 * @description Proyección geográfica y agrupación espacial adaptativa al zoom.
 * Cuando la vista está alejada, fusiona orígenes cercanos que se solaparían en pantalla;
 * al hacer zoom, los separa progresivamente para revelar ciudades y regiones concretas.
 * @module utils/originClusters
 */

import type { AggregatedOrigin } from '@/data/placeCoordinates';
import type { RegionId } from '@/utils/regions';

export interface MapPoint {
  x: number;
  y: number;
}

export interface OriginCluster {
  id: string;
  label: string;
  region: RegionId;
  count: number;
  rawKeys: string[];
  /** Número de orígenes canónicos agrupados en este nodo. */
  originCount: number;
  /** Coordenadas del centro en el espacio lógico del mapa (zoom = 1). */
  x: number;
  y: number;
}

const MAP_MARGIN = 45;

/** Proyección equirectangular coherente con las siluetas de `worldContinents.ts`. */
export function projectLatLng(lat: number, lng: number, width: number, height: number): MapPoint {
  const x = MAP_MARGIN + ((lng + 180) / 360) * (width - MAP_MARGIN * 2);
  const y = MAP_MARGIN + ((85 - lat) / 150) * (height - MAP_MARGIN * 2);
  return { x, y };
}

/**
 * Distancia mínima en píxeles de pantalla entre dos nodos antes de fusionarlos.
 * Con 11 px se mantienen separados los países europeos a zoom 1x mientras se
 * fusionan ciudades/subregiones muy próximas hasta que el usuario hace zoom.
 */
const MERGE_DISTANCE_PX = 11;

export function clusterOriginsByZoom(
  origins: ReadonlyArray<AggregatedOrigin>,
  width: number,
  height: number,
  zoom: number
): OriginCluster[] {
  const worldThreshold = MERGE_DISTANCE_PX / Math.max(zoom, 1);
  const thresholdSq = worldThreshold * worldThreshold;
  const clusters: Array<OriginCluster & { primaryLabel: string }> = [];

  // `origins` ya viene ordenado por `count` descendente: el nodo mayor actúa de ancla.
  for (const origin of origins) {
    const { x, y } = projectLatLng(origin.lat, origin.lng, width, height);

    const target = clusters.find((cluster) => {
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
