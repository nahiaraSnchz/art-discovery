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

export interface ArtworkDetail extends Artwork {
  /** Biografía breve o línea completa del artista (`artist_display`). */
  artistDisplay?: string;
  /** Dimensiones físicas (p. ej. "73.7 × 92.1 cm"). */
  dimensions?: string;
  /** Clasificación (p. ej. "Painting", "Print", "Sculpture"). */
  classification?: string;
  /** Estilo o movimiento artístico (p. ej. "Impressionism"). */
  style?: string;
  /** Línea de crédito / adquisición del museo. */
  creditLine?: string;
  /** Número de inventario del museo. */
  referenceNumber?: string;
  /** Sala donde se expone actualmente, o null si está en almacén. */
  galleryTitle?: string | null;
  /** Indica si la obra está en dominio público. */
  isPublicDomain?: boolean;
  /** Enlace a la ficha oficial en artic.edu. */
  museumUrl: string;
}

export interface ArtworkPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}