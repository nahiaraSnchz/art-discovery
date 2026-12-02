/**
 * @file OriginArtworksPanel.tsx
 * @description Panel de detalle que carga bajo demanda las obras de un origen
 * seleccionado en el mapamundi, reutilizando `ArtworkCard`, `SortSelect` y `Pagination`.
 * @module components/OriginArtworksPanel
 */

import type { CSSProperties } from 'react';
import type { Artwork, ArtworkPagination } from '@/types/artwork';
import type { CatalogSort } from '@/services/artService';
import type { OriginCluster } from '@/utils/originClusters';
import { REGIONS } from '@/utils/regions';
import { formatYear, type YearRange } from '@/utils/yearRange';
import { ArtworkCard } from '@/components/ArtworkCard';
import { SortSelect } from '@/components/SortSelect';
import { Pagination } from '@/components/Pagination';
import './OriginArtworksPanel.css';

interface OriginArtworksPanelProps {
  cluster: OriginCluster;
  yearRange: YearRange;
  artworks: Artwork[];
  pagination: ArtworkPagination | null;
  sort: CatalogSort;
  loading: boolean;
  error?: string;
  onSortChange: (sort: CatalogSort) => void;
  onPageChange: (page: number) => void;
  onSelectArtwork?: (artwork: Artwork) => void;
  onClose: () => void;
}

export function OriginArtworksPanel({
  cluster,
  yearRange,
  artworks,
  pagination,
  sort,
  loading,
  error,
  onSortChange,
  onPageChange,
  onSelectArtwork,
  onClose,
}: OriginArtworksPanelProps) {
  const region = REGIONS[cluster.region];
  const total = pagination?.total ?? cluster.count;
  const badgeStyle = {
    '--region-rgb': region.rgb.join(', '),
  } as CSSProperties;

  return (
    <section className="origin-panel" aria-label={`Obras de ${cluster.label}`}>
      <header className="origin-panel__header">
        <div className="origin-panel__title-group">
          <span className="origin-panel__region" style={badgeStyle}>
            {region.name}
          </span>
          <h2 className="origin-panel__title">{cluster.label}</h2>
          <p className="origin-panel__meta">
            {total.toLocaleString('es-ES')} {total === 1 ? 'obra' : 'obras'} entre{' '}
            {formatYear(yearRange.start)} y {formatYear(yearRange.end)}
          </p>
        </div>

        <div className="origin-panel__actions">
          <SortSelect id="map-origin-sort" value={sort} onChange={onSortChange} />
          <button
            type="button"
            className="origin-panel__close"
            onClick={onClose}
            aria-label="Cerrar detalle de origen"
          >
            Cerrar
          </button>
        </div>
      </header>

      {loading && artworks.length === 0 && (
        <div className="state-loading">Cargando obras de {cluster.label}...</div>
      )}

      {error && <div className="state-error">{error}</div>}

      {!loading && !error && artworks.length === 0 && (
        <div className="state-loading">
          No hay obras registradas para {cluster.label} en el periodo seleccionado.
        </div>
      )}

      {!error && artworks.length > 0 && (
        <>
          <div className={`art-grid ${loading ? 'art-grid--stale' : ''}`} aria-busy={loading}>
            {artworks.map((artwork) => (
              <ArtworkCard key={artwork.id} artwork={artwork} onSelect={onSelectArtwork} />
            ))}
          </div>

          {pagination && pagination.totalPages > 1 && (
            <Pagination
              page={pagination.page}
              totalPages={pagination.totalPages}
              disabled={loading}
              onPageChange={onPageChange}
            />
          )}
        </>
      )}
    </section>
  );
}