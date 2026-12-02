/**
 * @file drawConstellation.ts
 * @description Capa de constelación: líneas entre nodos vecinos y nodos agrupados por origen.
 * Solo recibe datos ya calculados (clústeres y enlaces); no proyecta ni filtra.
 * @module components/worldMap/drawConstellation
 */

import type { ConstellationLink } from '@/utils/constellation';
import { getClusterRadius, type OriginCluster } from '@/utils/originClusters';
import { REGIONS } from '@/utils/regions';

export interface ConstellationStyle {
  zoom: number;
  climateMode: boolean;
  hoveredId: string | null;
  selectedId: string | null;
}

const TAU = Math.PI * 2;

function circle(ctx: CanvasRenderingContext2D, x: number, y: number, diameter: number): void {
  ctx.beginPath();
  ctx.arc(x, y, diameter / 2, 0, TAU);
}

/** Líneas de constelación por región. */
export function drawConstellationLinks(
  ctx: CanvasRenderingContext2D,
  links: ReadonlyArray<ConstellationLink>,
  { zoom, climateMode }: Pick<ConstellationStyle, 'zoom' | 'climateMode'>
): void {
  ctx.save();
  ctx.lineWidth = 0.9 / zoom;
  const alpha = climateMode ? 95 / 255 : 42 / 255;

  for (const link of links) {
    const [r, g, b] = REGIONS[link.region].rgb;
    ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`;
    ctx.beginPath();
    ctx.moveTo(link.x1, link.y1);
    ctx.lineTo(link.x2, link.y2);
    ctx.stroke();
  }

  ctx.restore();
}

/** Nodos con halo, anillo de selección y contorno oscuro (legible sobre los biomas). */
export function drawClusterNodes(
  ctx: CanvasRenderingContext2D,
  clusters: ReadonlyArray<OriginCluster>,
  { zoom, climateMode, hoveredId, selectedId }: ConstellationStyle
): void {
  ctx.save();

  for (const cluster of clusters) {
    const isSelected = selectedId === cluster.id;
    const active = hoveredId === cluster.id || isSelected;
    const [r, g, b] = REGIONS[cluster.region].rgb;
    const core = getClusterRadius(cluster.count, zoom);

    ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${active ? 105 / 255 : 42 / 255})`;
    circle(ctx, cluster.x, cluster.y, core * (active ? 3.5 : 2.6));
    ctx.fill();

    ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${active ? 195 / 255 : 105 / 255})`;
    circle(ctx, cluster.x, cluster.y, core * (active ? 2.2 : 1.65));
    ctx.fill();

    if (isSelected) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.lineWidth = 1.5 / zoom;
      circle(ctx, cluster.x, cluster.y, core * 2.55);
      ctx.stroke();
    }

    ctx.strokeStyle = `rgba(13, 15, 18, ${climateMode ? 230 / 255 : 160 / 255})`;
    ctx.lineWidth = 1.35 / zoom;
    ctx.fillStyle = active ? 'rgb(255, 255, 255)' : `rgb(${r}, ${g}, ${b})`;
    circle(ctx, cluster.x, cluster.y, core * (active ? 1.2 : 1.08));
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}
