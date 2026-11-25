/**
 * @file artwork.ts
 * @description Modelo de dominio para las obras de arte y paginación en Art Discovery.
 * Define las entidades y contratos de datos agnósticos a la API consumida,
 * asegurando un tipado estricto en toda la aplicación.
 * @module types/artwork
 */

import type { YearPeriod } from '@/utils/yearRange';

export interface Artwork {
  id: string | number;
  title: string;
  artist: string;
  /** Fecha tal y como la muestra el museo (p. ej. "c. 1885–90"). */
  date: string;
  /** Periodo de creación normalizado; null si la API no aporta fechas fiables. */
  period: YearPeriod | null;
  medium: string;
  origin?: string;
  imageUrl: string | null;
  department?: string;
  description?: string;
}

export interface ArtworkPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
