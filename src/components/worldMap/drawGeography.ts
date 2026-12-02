/**
 * @file drawGeography.ts
 * @description Capa geográfica: rejilla y siluetas de los continentes activos, dibujadas con
 * `Path2D` en el espacio lógico del mapa. Sin lógica de negocio, de clima ni de API.
 * @module components/worldMap/drawGeography
 */

import { CONTINENT_LIST } from '@/data/continentRegistry';
import type { ActiveRegions, MapProjection } from '@/types/map';
import type { ContinentGeometry } from '@/utils/continentGeometry';
import { LAT_MAX, LAT_MIN } from '@/utils/mapProjection';

export interface GeographyStyle {
  /** Zoom actual: mantiene grosores de línea constantes en pantalla. */
  zoom: number;
  /** Con el clima activo las siluetas solo se contornean (el relleno lo pone la capa climática). */
  climateMode: boolean;
}

/** Meridianos y paralelos de referencia. */
export function drawGraticule(
  ctx: CanvasRenderingContext2D,
  projection: MapProjection,
  zoom: number
): void {
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.055)';
  ctx.lineWidth = 1 / zoom;
  ctx.beginPath();

  for (let lng = -180; lng <= 180; lng += 30) {
    const top = projection.project(LAT_MAX, lng);
    const bottom = projection.project(LAT_MIN, lng);
    ctx.moveTo(top.x, top.y);
    ctx.lineTo(bottom.x, bottom.y);
  }

  for (let lat = -60; lat <= 60; lat += 30) {
    const left = projection.project(lat, -180);
    const right = projection.project(lat, 180);
    ctx.moveTo(left.x, left.y);
    ctx.lineTo(right.x, right.y);
  }

  ctx.stroke();
  ctx.restore();
}

/** Dibuja únicamente las siluetas de los continentes activos. */
export function drawContinentShapes(
  ctx: CanvasRenderingContext2D,
  geometry: ContinentGeometry,
  active: ActiveRegions,
  { zoom, climateMode }: GeographyStyle
): void {
  ctx.save();
  ctx.lineWidth = 1.2 / zoom;
  ctx.lineJoin = 'round';
  ctx.fillStyle = 'rgb(24, 28, 36)';
  ctx.strokeStyle = climateMode ? 'rgba(115, 135, 160, 0.53)' : 'rgba(90, 110, 140, 0.39)';

  for (const continent of CONTINENT_LIST) {
    if (!active.has(continent.id)) continue;
    const path = geometry.getPath(continent.id);
    if (!climateMode) ctx.fill(path);
    ctx.stroke(path);
  }

  ctx.restore();
}
