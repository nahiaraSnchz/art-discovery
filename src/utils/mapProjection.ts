/**
 * @file mapProjection.ts
 * @description Proyección equirectangular pura (lat/lng ↔ viewBox SVG ↔ lienzo).
 * El viewBox común `0 0 360 150` cubre `lng ∈ [-180, 180]` y `lat ∈ [-65, 85]`, de modo que
 * `x = lng + 180` e `y = 85 - lat`. El lienzo es una transformación afín de ese viewBox
 * (con margen), por lo que costas, clima y nodos comparten exactamente el mismo mapeo.
 * @module utils/mapProjection
 */

import type { AffineMatrix, GeoPoint, MapPoint, MapProjection, ViewBox } from '@/types/map';

export const LNG_MIN = -180;
export const LNG_MAX = 180;
export const LAT_MAX = 85;
export const LAT_MIN = -65;

/** Margen (px) entre el borde del lienzo y el área cartografiada. */
export const MAP_MARGIN = 45;

/** viewBox SVG común a todos los continentes. */
export const WORLD_VIEWBOX: ViewBox = {
  minX: 0,
  minY: 0,
  width: LNG_MAX - LNG_MIN,
  height: LAT_MAX - LAT_MIN,
};

/** lat/lng → viewBox SVG común. */
export function latLngToViewBox(lat: number, lng: number): MapPoint {
  return { x: lng - LNG_MIN, y: LAT_MAX - lat };
}

/** viewBox SVG común → lat/lng. */
export function viewBoxToLatLng(x: number, y: number): GeoPoint {
  return { lat: LAT_MAX - y, lng: x + LNG_MIN };
}

/**
 * Crea la proyección equirectangular para un lienzo de `width × height` píxeles.
 * @param margin Margen interior en píxeles (por defecto `MAP_MARGIN`).
 */
export function createEquirectangularProjection(
  width: number,
  height: number,
  margin: number = MAP_MARGIN
): MapProjection {
  const scaleX = (width - margin * 2) / WORLD_VIEWBOX.width;
  const scaleY = (height - margin * 2) / WORLD_VIEWBOX.height;

  const viewBoxMatrix: AffineMatrix = {
    a: scaleX,
    b: 0,
    c: 0,
    d: scaleY,
    e: margin - WORLD_VIEWBOX.minX * scaleX,
    f: margin - WORLD_VIEWBOX.minY * scaleY,
  };

  const viewBoxToCanvas = ({ x, y }: MapPoint): MapPoint => ({
    x: viewBoxMatrix.a * x + viewBoxMatrix.e,
    y: viewBoxMatrix.d * y + viewBoxMatrix.f,
  });

  return {
    width,
    height,
    viewBoxMatrix,
    viewBoxToCanvas,
    project: (lat, lng) => viewBoxToCanvas(latLngToViewBox(lat, lng)),
    unproject: (x, y) =>
      viewBoxToLatLng(
        (x - viewBoxMatrix.e) / viewBoxMatrix.a,
        (y - viewBoxMatrix.f) / viewBoxMatrix.d
      ),
  };
}
