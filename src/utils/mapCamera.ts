/**
 * @file mapCamera.ts
 * @description Cámara 2D (zoom + pan) como funciones puras e inmutables.
 * Convención: `screen = world * zoom + offset`, con `world` en el espacio lógico del lienzo.
 * @module utils/mapCamera
 */

import type { MapPoint } from '@/types/map';

export interface MapCamera {
  zoom: number;
  offsetX: number;
  offsetY: number;
}

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 8;

export const IDENTITY_CAMERA: Readonly<MapCamera> = { zoom: 1, offsetX: 0, offsetY: 0 };

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Mantiene el mapa cubriendo siempre todo el lienzo. */
export function clampCamera(camera: MapCamera, width: number, height: number): MapCamera {
  return {
    zoom: camera.zoom,
    offsetX: clamp(camera.offsetX, width * (1 - camera.zoom), 0),
    offsetY: clamp(camera.offsetY, height * (1 - camera.zoom), 0),
  };
}

/** Escala la vista por `factor` manteniendo fijo el punto de pantalla `(anchorX, anchorY)`. */
export function zoomCameraAt(
  camera: MapCamera,
  factor: number,
  anchorX: number,
  anchorY: number,
  width: number,
  height: number
): MapCamera {
  const zoom = clamp(camera.zoom * factor, MIN_ZOOM, MAX_ZOOM);
  if (zoom === camera.zoom) return camera;
  const ratio = zoom / camera.zoom;
  return clampCamera(
    {
      zoom,
      offsetX: anchorX - (anchorX - camera.offsetX) * ratio,
      offsetY: anchorY - (anchorY - camera.offsetY) * ratio,
    },
    width,
    height
  );
}

/** Desplaza la vista `(dx, dy)` píxeles de pantalla. */
export function panCamera(
  camera: MapCamera,
  dx: number,
  dy: number,
  width: number,
  height: number
): MapCamera {
  return clampCamera(
    { zoom: camera.zoom, offsetX: camera.offsetX + dx, offsetY: camera.offsetY + dy },
    width,
    height
  );
}

/** Pantalla → espacio lógico del mapa. */
export function screenToWorld(camera: MapCamera, x: number, y: number): MapPoint {
  return { x: (x - camera.offsetX) / camera.zoom, y: (y - camera.offsetY) / camera.zoom };
}

/** Espacio lógico del mapa → pantalla. */
export function worldToScreen(camera: MapCamera, x: number, y: number): MapPoint {
  return { x: x * camera.zoom + camera.offsetX, y: y * camera.zoom + camera.offsetY };
}
