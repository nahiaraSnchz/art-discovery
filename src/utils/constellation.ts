/**
 * @file constellation.ts
 * @description Cálculo puro de las líneas de constelación y hit-testing de nodos. No depende de
 * p5, del DOM ni del modelo climático.
 * @module utils/constellation
 */

import { getClusterRadius, type OriginCluster } from '@/utils/originClusters';
import type { RegionId } from '@/utils/regions';

export interface ConstellationLink {
  region: RegionId;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/** Distancia máxima (espacio lógico) entre dos nodos para enlazarlos. */
const MAX_LINK_DISTANCE = 140;
/** Vecinos más cercanos de la misma región a los que se conecta cada nodo. */
const LINKS_PER_NODE = 2;

/** Conecta cada nodo con sus vecinos más cercanos de la misma región. */
export function buildConstellationLinks(
  clusters: ReadonlyArray<OriginCluster>,
  maxDistance: number = MAX_LINK_DISTANCE,
  neighbors: number = LINKS_PER_NODE
): ConstellationLink[] {
  const links: ConstellationLink[] = [];
  const maxSq = maxDistance * maxDistance;

  for (let i = 0; i < clusters.length; i++) {
    const current = clusters[i];
    const nearest: Array<{ other: OriginCluster; distSq: number }> = [];

    for (let j = 0; j < clusters.length; j++) {
      if (j === i) continue;
      const other = clusters[j];
      if (other.region !== current.region) continue;
      const dx = other.x - current.x;
      const dy = other.y - current.y;
      const distSq = dx * dx + dy * dy;
      if (distSq >= maxSq) continue;
      nearest.push({ other, distSq });
    }

    nearest.sort((a, b) => a.distSq - b.distSq);
    for (const { other } of nearest.slice(0, neighbors)) {
      links.push({
        region: current.region,
        x1: current.x,
        y1: current.y,
        x2: other.x,
        y2: other.y,
      });
    }
  }

  return links;
}

/**
 * Nodo bajo el punto `(worldX, worldY)` (espacio lógico) o `null`.
 * Se recorre en orden inverso para priorizar los nodos dibujados encima.
 */
export function findClusterAt(
  clusters: ReadonlyArray<OriginCluster>,
  worldX: number,
  worldY: number,
  zoom: number
): OriginCluster | null {
  const sizeScale = Math.pow(zoom, 0.65);
  for (let i = clusters.length - 1; i >= 0; i--) {
    const cluster = clusters[i];
    const hitRadius = Math.max(getClusterRadius(cluster.count, zoom) * 1.9, 9 / sizeScale);
    if (Math.hypot(worldX - cluster.x, worldY - cluster.y) <= hitRadius) {
      return cluster;
    }
  }
  return null;
}
