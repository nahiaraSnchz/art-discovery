/**
 * @file map.ts
 * @description Contratos compartidos por la capa cartográfica: proyección, geometría de
 * continentes y selección de regiones activas. Sin dependencias de React ni de p5.
 * @module types/map
 */

import type { RegionId } from '@/utils/regions';

/** Punto en el espacio lógico del lienzo (píxeles con zoom = 1) o del viewBox SVG. */
export interface MapPoint {
  x: number;
  y: number;
}

/** Coordenada geográfica en grados. */
export interface GeoPoint {
  lat: number;
  lng: number;
}

/** Equivalente tipado del atributo SVG `viewBox`. */
export interface ViewBox {
  minX: number;
  minY: number;
  width: number;
  height: number;
}

/** Matriz afín 2D con la convención de `DOMMatrix2DInit` / SVG `matrix(a b c d e f)`. */
export interface AffineMatrix {
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
}

/**
 * Estrategia de proyección cartográfica. Es la única fuente de verdad para convertir entre
 * lat/lng, coordenadas del viewBox SVG y coordenadas de lienzo; la comparten siluetas,
 * rejilla climática y nodos de origen.
 */
export interface MapProjection {
  /** Ancho lógico del lienzo en píxeles. */
  readonly width: number;
  /** Alto lógico del lienzo en píxeles. */
  readonly height: number;
  /** lat/lng → lienzo. */
  project(lat: number, lng: number): MapPoint;
  /** lienzo → lat/lng (inversa exacta de `project`). */
  unproject(x: number, y: number): GeoPoint;
  /** Coordenadas del viewBox SVG común → lienzo. */
  viewBoxToCanvas(point: MapPoint): MapPoint;
  /** Matriz afín que lleva el viewBox común al lienzo (para `Path2D.addPath`). */
  readonly viewBoxMatrix: AffineMatrix;
}

/** Conjunto inmutable de continentes visibles; única fuente de verdad del filtrado. */
export type ActiveRegions = ReadonlySet<RegionId>;

/** Definición completa de un continente: metadatos + geometría aislada. */
export interface ContinentDefinition {
  readonly id: RegionId;
  readonly name: string;
  readonly rgb: readonly [number, number, number];
  /** viewBox común a todos los continentes (coherente con `MapProjection`). */
  readonly viewBox: ViewBox;
  /** Atributo `d` SVG con todos los polígonos del continente (incluidas sus islas). */
  readonly pathData: string;
}
