/**
 * @file climateLayer.ts
 * @description Motor de la capa paleoclimática. Precalcula y cachea la rejilla de ruido
 * y coordenadas geográficas, y pinta vectorialmente solo las celdas visibles en el viewport
 * actual sobre el contexto transformado, evitando pixelados a cualquier nivel de zoom.
 * No conoce p5, React ni HTTP.
 * @module utils/climateLayer
 */

import type { MapProjection } from '@/types/map';
import { getBiomeRgb, getClimateStats } from '@/utils/climateModel';

/** Tamaño (px en coordenadas base del mapa) de cada celda de la rejilla de biomas. */
const CLIMATE_CELL_SIZE = 7;

/** Función de ruido 2D normalizada en [0, 1] (p. ej. `p5.noise`). */
export type NoiseFn = (x: number, y: number) => number;

export interface ClimateDrawParams {
  projection: MapProjection;
  /** Año histórico a representar. */
  year: number;
  /** Contorno (en coordenadas de lienzo) donde se permite pintar el clima. */
  mask: Path2D;
}

export interface ClimateLayer {
  /** Pinta el clima recortado por `mask` sobre `ctx` (respeta la transformación activa de `ctx`). */
  draw(ctx: CanvasRenderingContext2D, params: ClimateDrawParams): void;
  /** Libera cachés. */
  dispose(): void;
}

interface NoiseGrid {
  width: number;
  height: number;
  cols: number;
  rows: number;
  /** Ruido normalizado [0..1] por celda (`col * rows + row`). */
  noise: Float32Array;
  lngByCol: Float32Array;
  latByRow: Float32Array;
}

function buildNoiseGrid(projection: MapProjection, noise: NoiseFn): NoiseGrid {
  const { width, height } = projection;
  const cols = Math.ceil(width / CLIMATE_CELL_SIZE);
  const rows = Math.ceil(height / CLIMATE_CELL_SIZE);
  const values = new Float32Array(cols * rows);
  const lngByCol = new Float32Array(cols);
  const latByRow = new Float32Array(rows);

  for (let row = 0; row < rows; row++) {
    const centerY = row * CLIMATE_CELL_SIZE + CLIMATE_CELL_SIZE * 0.5;
    latByRow[row] = projection.unproject(0, centerY).lat;
  }

  for (let col = 0; col < cols; col++) {
    const centerX = col * CLIMATE_CELL_SIZE + CLIMATE_CELL_SIZE * 0.5;
    const lng = projection.unproject(centerX, 0).lng;
    lngByCol[col] = lng;
    const colOffset = col * rows;

    for (let row = 0; row < rows; row++) {
      const lat = latByRow[row];
      const nMacro = noise((lng + 180) * 0.032, (85 - lat) * 0.042);
      const nDetail = noise((lng + 180) * 0.11 + 40, (85 - lat) * 0.12 + 40);
      const rawNoise = nMacro * 0.72 + nDetail * 0.28;
      values[colOffset + row] = Math.min(1, Math.max(0, (rawNoise - 0.28) / 0.44));
    }
  }

  return { width, height, cols, rows, noise: values, lngByCol, latByRow };
}

/**
 * Calcula el rango de columnas y filas visibles en el viewport a partir de la matriz 2D activa.
 */
function getVisibleCellBounds(
  ctx: CanvasRenderingContext2D,
  grid: NoiseGrid
): { startCol: number; endCol: number; startRow: number; endRow: number; zoomScale: number } {
  const transform = ctx.getTransform();
  const dpr = ctx.canvas.width > 0 && grid.width > 0 ? ctx.canvas.width / grid.width : 1;
  const zoomScale = Math.max(0.01, transform.a / dpr);

  // Convertimos las esquinas del canvas físico a coordenadas del mundo del mapa
  const inv = transform.inverse();
  const topLeft = inv.transformPoint(new DOMPoint(0, 0));
  const bottomRight = inv.transformPoint(new DOMPoint(ctx.canvas.width, ctx.canvas.height));

  const minX = Math.min(topLeft.x, bottomRight.x);
  const maxX = Math.max(topLeft.x, bottomRight.x);
  const minY = Math.min(topLeft.y, bottomRight.y);
  const maxY = Math.max(topLeft.y, bottomRight.y);

  return {
    startCol: Math.max(0, Math.floor(minX / CLIMATE_CELL_SIZE)),
    endCol: Math.min(grid.cols, Math.ceil(maxX / CLIMATE_CELL_SIZE)),
    startRow: Math.max(0, Math.floor(minY / CLIMATE_CELL_SIZE)),
    endRow: Math.min(grid.rows, Math.ceil(maxY / CLIMATE_CELL_SIZE)),
    zoomScale,
  };
}

/**
 * Crea el motor climático.
 * @param noise Función de ruido inyectada (permite usar `p5.noise` sin acoplar el módulo a p5).
 */
export function createClimateLayer(noise: NoiseFn): ClimateLayer {
  let grid: NoiseGrid | null = null;

  const ensureGrid = (projection: MapProjection): NoiseGrid => {
    const { width, height } = projection;
    if (!grid || grid.width !== width || grid.height !== height) {
      grid = buildNoiseGrid(projection, noise);
    }
    return grid;
  };

  return {
    draw(ctx, { projection, year, mask }) {
      if (projection.width <= 0 || projection.height <= 0) return;

      const currentGrid = ensureGrid(projection);
      const stats = getClimateStats(Math.round(year));
      const { startCol, endCol, startRow, endRow, zoomScale } = getVisibleCellBounds(
        ctx,
        currentGrid
      );

      ctx.save();
      ctx.clip(mask);

      ctx.strokeStyle = 'rgba(13, 15, 18, 0.28)';
      ctx.lineWidth = 0.6 / zoomScale;

      let lastColorKey = -1;

      for (let col = startCol; col < endCol; col++) {
        const x = col * CLIMATE_CELL_SIZE;
        const lng = currentGrid.lngByCol[col];
        const colOffset = col * currentGrid.rows;

        for (let row = startRow; row < endRow; row++) {
          const y = row * CLIMATE_CELL_SIZE;
          const [r, g, b] = getBiomeRgb(
            currentGrid.noise[colOffset + row],
            currentGrid.latByRow[row],
            lng,
            stats
          );
          const colorKey = (r << 16) | (g << 8) | b;
          if (colorKey !== lastColorKey) {
            ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
            lastColorKey = colorKey;
          }

          ctx.fillRect(x, y, CLIMATE_CELL_SIZE, CLIMATE_CELL_SIZE);
          ctx.strokeRect(x, y, CLIMATE_CELL_SIZE, CLIMATE_CELL_SIZE);
        }
      }

      ctx.restore();
    },
    dispose() {
      grid = null;
    },
  };
}