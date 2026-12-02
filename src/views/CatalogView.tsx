/**
 * @file CatalogView.tsx
 * @description Vista del catálogo paginado con búsqueda por texto, ordenación y filtro de periodo.
 * @module views/CatalogView
 */

import { useEffect, useState } from 'react';
import type { Artwork } from '@/types/artwork';
import { fetchCatalog, type CatalogPage, type CatalogSort } from '@/services/artService';
import { useCatalogBounds } from '@/hooks/useCatalogBounds';
import { useDebounce } from '@/hooks/useDebounce';
import {
  getFullYearRange,
  isFullYearRange,
  normalizeYearRange,
  reconcileYearRange,
  type YearBounds,
  type YearRange,
} from '@/utils/yearRange';
import { SearchBar } from '@/components/SearchBar';
import { SortSelect } from '@/components/SortSelect';
import { YearRangeSlider } from '@/components/YearRangeSlider';
import { ArtworkCard } from '@/components/ArtworkCard';
import { ArtworkDetailModal } from '@/components/ArtworkDetailModal';
import { Pagination } from '@/components/Pagination';

const PAGE_SIZE = 12;

interface CatalogResult {
  key: string;
  data?: CatalogPage;
  error?: string;
}

interface FilterPreference {
  bounds: YearBounds;
  range: YearRange;
}

export function CatalogView() {
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const [sort, setSort] = useState<CatalogSort>('relevance');
  const [preference, setPreference] = useState<FilterPreference | null>(null);
  const [catalogResult, setCatalogResult] = useState<CatalogResult | null>(null);
  const [selectedArtwork, setSelectedArtwork] = useState<Artwork | null>(null);

  const debouncedQuery = useDebounce(searchTerm.trim(), 450);
  const { bounds, ready: boundsReady } = useCatalogBounds(debouncedQuery);

  const effectiveRange: YearRange | null = bounds
    ? preference
      ? reconcileYearRange(preference.range, preference.bounds, bounds)
      : getFullYearRange(bounds)
    : null;

  const activeRange =
    bounds && effectiveRange && !isFullYearRange(effectiveRange, bounds) ? effectiveRange : null;
  const rangeStart = activeRange?.start ?? null;
  const rangeEnd = activeRange?.end ?? null;
  const rangeKey = activeRange ? `${rangeStart}:${rangeEnd}` : 'all';
  const debouncedRangeKey = useDebounce(rangeKey, 350);

  const isRequestReady = boundsReady && debouncedRangeKey === rangeKey;
  const requestKey = JSON.stringify([debouncedQuery, page, sort, rangeKey]);
  const loading = !isRequestReady || catalogResult?.key !== requestKey;
  const catalogData = catalogResult?.data;
  const error = !loading ? catalogResult?.error : undefined;

  useEffect(() => {
    if (!isRequestReady) return;

    const controller = new AbortController();
    const yearRange =
      rangeStart !== null && rangeEnd !== null ? { start: rangeStart, end: rangeEnd } : null;

    fetchCatalog(
      { search: debouncedQuery, page, limit: PAGE_SIZE, yearRange, sort },
      controller.signal
    )
      .then((data) => {
        if (!controller.signal.aborted) setCatalogResult({ key: requestKey, data });
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setCatalogResult({
          key: requestKey,
          error: err instanceof Error ? err.message : 'Error desconocido al cargar las obras',
        });
      });

    return () => controller.abort();
  }, [isRequestReady, requestKey, debouncedQuery, page, sort, rangeStart, rangeEnd]);

  const handleSearchChange = (value: string) => {
    setSearchTerm(value);
    setPage(1);
  };

  const handleSortChange = (value: CatalogSort) => {
    setSort(value);
    setPage(1);
  };

  const handleYearRangeChange = (nextRange: YearRange) => {
    if (!bounds) return;
    setPreference({ bounds, range: normalizeYearRange(nextRange, bounds) });
    setPage(1);
  };

  const goToPage = (nextPage: number) => {
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const totalPages = catalogData?.pagination.totalPages ?? 1;
  const total = catalogData?.pagination.total ?? 0;
  const artworks = catalogData?.artworks ?? [];
  const resultLabel = loading
    ? 'Actualizando…'
    : `${total.toLocaleString('es-ES')} ${total === 1 ? 'obra' : 'obras'}`;
  const searchLabel = debouncedQuery ? ` para “${debouncedQuery}”` : '';

  return (
    <section aria-label="Catálogo de obras">
      <SearchBar value={searchTerm} onChange={handleSearchChange} />

      <div className="catalog-toolbar">
        {sort !== 'relevance' && (
          <span className="catalog-toolbar__hint">Se omiten las obras sin fecha registrada</span>
        )}
        <SortSelect value={sort} onChange={handleSortChange} />
      </div>

      {bounds && effectiveRange && (
        <YearRangeSlider
          bounds={bounds}
          value={effectiveRange}
          onChange={handleYearRangeChange}
          idPrefix="catalog-year"
          resultLabel={resultLabel}
        />
      )}

      {loading && !catalogData && <div className="state-loading">Cargando obras...</div>}
      {error && <div className="state-error">{error}</div>}

      {!loading && !error && catalogData && artworks.length === 0 && (
        <div className="state-loading">
          {activeRange
            ? `No se encontraron obras${searchLabel} dentro del periodo seleccionado.`
            : `No se encontraron obras${searchLabel}. Prueba con otro término.`}
        </div>
      )}

      {!error && catalogData && artworks.length > 0 && (
        <>
          <div className={`art-grid ${loading ? 'art-grid--stale' : ''}`} aria-busy={loading}>
            {artworks.map((art) => (
              <ArtworkCard key={art.id} artwork={art} onSelect={setSelectedArtwork} />
            ))}
          </div>

          <Pagination
            page={page}
            totalPages={totalPages}
            disabled={loading}
            onPageChange={goToPage}
          />
        </>
      )}

      {selectedArtwork && (
        <ArtworkDetailModal artwork={selectedArtwork} onClose={() => setSelectedArtwork(null)} />
      )}
    </section>
  );
}