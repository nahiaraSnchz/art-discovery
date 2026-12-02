/**
 * @file climateLayer.ts
 * @description Motor de la capa paleoclimática. Genera y cachea el ruido y el ráster de biomas
 * (independientes de los continentes) y lo recorta con la máscara de continentes activos que
 * recibe en cada `draw`. Cambiar los continentes activos solo cambia la máscara: el clima de los
 * continentes visibles no se recalcula ni se altera. No conoce p5, React ni HTTP.
 * @module utils/climateLayer
 */

import type { MapProjection } from '@/types/map';
import { getBiomeRgb, getClimateStats } from '@/utils/climateModel';

/** Tamaño (px) de cada celda de la rejilla de biomas. */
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
  /** Libera ráster y cachés. */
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

function paintBiomeRaster(canvas: HTMLCanvasElement, grid: NoiseGrid, year: number): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const stats = getClimateStats(year);

  ctx.strokeStyle = 'rgba(13, 15, 18, 0.28)';
  ctx.lineWidth = 0.6;

  let lastColorKey = -1;

  for (let col = 0; col < grid.cols; col++) {
    const x = col * CLIMATE_CELL_SIZE;
    const lng = grid.lngByCol[col];
    const colOffset = col * grid.rows;

    for (let row = 0; row < grid.rows; row++) {
      const y = row * CLIMATE_CELL_SIZE;
      const [r, g, b] = getBiomeRgb(grid.noise[colOffset + row], grid.latByRow[row], lng, stats);
      const colorKey = (r << 16) | (g << 8) | b;
      if (colorKey !== lastColorKey) {
        ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
        lastColorKey = colorKey;
      }

      ctx.fillRect(x, y, CLIMATE_CELL_SIZE, CLIMATE_CELL_SIZE);
      ctx.strokeRect(x, y, CLIMATE_CELL_SIZE, CLIMATE_CELL_SIZE);
    }
  }
}

/**
 * Crea el motor climático.
 * @param noise Función de ruido inyectada (permite usar `p5.noise` sin acoplar el módulo a p5).
 */
export function createClimateLayer(noise: NoiseFn): ClimateLayer {
  let grid: NoiseGrid | null = null;
  let raster: HTMLCanvasElement | null = null;
  let rasterKey = '';

  const ensureRaster = (projection: MapProjection, year: number): HTMLCanvasElement => {
    const { width, height } = projection;
    const roundedYear = Math.round(year);

    if (!grid || grid.width !== width || grid.height !== height) {
      grid = buildNoiseGrid(projection, noise);
      rasterKey = '';
    }

    if (!raster) raster = document.createElement('canvas');
    if (raster.width !== width || raster.height !== height) {
      raster.width = width;
      raster.height = height;
      rasterKey = '';
    }

    const key = `${width}x${height}:${roundedYear}`;
    if (key !== rasterKey) {
      paintBiomeRaster(raster, grid, roundedYear);
      rasterKey = key;
    }
    return raster;
  };

  return {
    draw(ctx, { projection, year, mask }) {
      if (projection.width <= 0 || projection.height <= 0) return;
      const source = ensureRaster(projection, year);

      ctx.save();
      ctx.clip(mask);
      ctx.drawImage(source, 0, 0, projection.width, projection.height);
      ctx.restore();
    },
    dispose() {
      grid = null;
      raster = null;
      rasterKey = '';
    },
  };
}
