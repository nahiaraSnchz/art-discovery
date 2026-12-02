/**
 * @file MapView.tsx
 * @description Vista del mapamundi conectada a la misma API y reglas de periodo que el catálogo.
 * Carga agregados por origen en vista global y bajo demanda las obras de cada nodo al seleccionarlo.
 * @module views/MapView
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Artwork } from '@/types/artwork';

import {
  fetchCatalog,
  fetchOriginCounts,
  type CatalogPage,
  type CatalogSort,
} from '@/services/artService';
import { aggregateOriginBuckets, type AggregatedOrigin } from '@/data/placeCoordinates';
import type { ActiveRegions } from '@/types/map';
import type { OriginCluster } from '@/utils/originClusters';
import {
  countArtworksByRegion,
  filterOriginsByRegions,
  summarizeOrigins,
} from '@/utils/regionFilter';
import { useActiveRegions } from '@/hooks/useActiveRegions';
import { useCatalogBounds } from '@/hooks/useCatalogBounds';
import { useDebounce } from '@/hooks/useDebounce';
import {
  getFullYearRange,
  isFullYearRange,
  normalizeYearRange,
  type YearRange,
} from '@/utils/yearRange';
import { YearRangeSlider } from '@/components/YearRangeSlider';
import { RegionFilterBar } from '@/components/RegionFilterBar';
import { WorldMap } from '@/components/WorldMap';
import { OriginArtworksPanel } from '@/components/OriginArtworksPanel';
import { ArtworkDetailModal } from '@/components/ArtworkDetailModal';

const DETAIL_PAGE_SIZE = 12;
const NO_ORIGINS: ReadonlyArray<AggregatedOrigin> = [];

interface AggregationResult {
  key: string;
  origins: AggregatedOrigin[];
  totalInRange: number;
  error?: string;
}

interface DetailResult {
  key: string;
  data?: CatalogPage;
  error?: string;
}

export function MapView() {
  const { bounds, ready: boundsReady, failed: boundsFailed } = useCatalogBounds('');
  const [userRange, setUserRange] = useState<YearRange | null>(null);
  const [aggResult, setAggResult] = useState<AggregationResult | null>(null);

  // Estado del panel de detalle al pulsar un origen en el mapa
  const [selectedCluster, setSelectedCluster] = useState<OriginCluster | null>(null);
  const [detailPage, setDetailPage] = useState<number>(1);
  const [detailSort, setDetailSort] = useState<CatalogSort>('relevance');
  const [detailResult, setDetailResult] = useState<DetailResult | null>(null);
  const [selectedArtwork, setSelectedArtwork] = useState<Artwork | null>(null);

  // Si el nodo abierto pertenece a un continente que se desactiva, se cierra el panel.
  const handleActiveRegionsChange = useCallback((next: ActiveRegions) => {
    setSelectedCluster((current) => (current && !next.has(current.region) ? null : current));
    setDetailPage(1);
  }, []);
  const { activeRegions, toggleRegion, showAll, hideAll } =
    useActiveRegions(handleActiveRegionsChange);

  const effectiveRange: YearRange | null = bounds
    ? userRange
      ? normalizeYearRange(userRange, bounds)
      : getFullYearRange(bounds)
    : null;

  const activeRange =
    bounds && effectiveRange && !isFullYearRange(effectiveRange, bounds) ? effectiveRange : null;
  const rangeStart = activeRange?.start ?? null;
  const rangeEnd = activeRange?.end ?? null;
  const rangeKey = activeRange ? `${rangeStart}:${rangeEnd}` : 'all';
  const debouncedRangeKey = useDebounce(rangeKey, 350);

  const isAggReady = boundsReady && debouncedRangeKey === rangeKey;
  const aggLoading = !isAggReady || aggResult?.key !== rangeKey;

  useEffect(() => {
    if (!isAggReady) return;

    const controller = new AbortController();
    const yearRange =
      rangeStart !== null && rangeEnd !== null ? { start: rangeStart, end: rangeEnd } : null;

    fetchOriginCounts(yearRange, controller.signal)
      .then(({ buckets, totalInRange }) => {
        if (controller.signal.aborted) return;
        const { origins } = aggregateOriginBuckets(buckets);
        setAggResult({ key: rangeKey, origins, totalInRange });
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setAggResult({
          key: rangeKey,
          origins: [],
          totalInRange: 0,
          error: err instanceof Error ? err.message : 'Error al cargar los orígenes del mapa',
        });
      });

    return () => controller.abort();
  }, [isAggReady, rangeKey, rangeStart, rangeEnd]);

  const originKeysSignature = selectedCluster ? selectedCluster.rawKeys.join('|') : '';
  const detailRequestKey = selectedCluster
    ? JSON.stringify([originKeysSignature, rangeKey, detailSort, detailPage])
    : '';
  const isDetailReady = Boolean(selectedCluster) && isAggReady;
  const detailLoading = isDetailReady && detailResult?.key !== detailRequestKey;

  useEffect(() => {
    if (!isDetailReady || !selectedCluster) return;

    const controller = new AbortController();
    const yearRange =
      rangeStart !== null && rangeEnd !== null ? { start: rangeStart, end: rangeEnd } : null;

    fetchCatalog(
      {
        search: '',
        originKeys: selectedCluster.rawKeys,
        yearRange,
        sort: detailSort,
        page: detailPage,
        limit: DETAIL_PAGE_SIZE,
      },
      controller.signal
    )
      .then((data) => {
        if (!controller.signal.aborted) {
          setDetailResult({ key: detailRequestKey, data });
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setDetailResult({
          key: detailRequestKey,
          error: err instanceof Error ? err.message : 'Error al cargar las obras del origen',
        });
      });

    return () => controller.abort();
  }, [
    isDetailReady,
    selectedCluster,
    detailRequestKey,
    detailSort,
    detailPage,
    rangeStart,
    rangeEnd,
  ]);

  const handleRangeChange = (nextRange: YearRange) => {
    if (!bounds) return;
    setUserRange(normalizeYearRange(nextRange, bounds));
    setDetailPage(1);
  };

  const handleSelectCluster = (cluster: OriginCluster) => {
    setSelectedCluster(cluster);
    setDetailPage(1);
  };

  const allOrigins = aggResult?.origins ?? NO_ORIGINS;
  const visibleOrigins = useMemo(
    () => filterOriginsByRegions(allOrigins, activeRegions),
    [allOrigins, activeRegions]
  );
  const artworkCountsByRegion = useMemo(() => countArtworksByRegion(allOrigins), [allOrigins]);
  const { mappedArtworks, originCount } = useMemo(
    () => summarizeOrigins(visibleOrigins),
    [visibleOrigins]
  );
  const resultLabel = aggLoading
    ? 'Actualizando…'
    : `${mappedArtworks.toLocaleString('es-ES')} obras en ${originCount} orígenes`;

  return (
    <section aria-label="Mapa mundi de obras artísticas">
      {bounds && effectiveRange && (
        <YearRangeSlider
          bounds={bounds}
          value={effectiveRange}
          onChange={handleRangeChange}
          idPrefix="map-year"
          resultLabel={resultLabel}
        />
      )}

      <RegionFilterBar
        activeRegions={activeRegions}
        artworkCounts={artworkCountsByRegion}
        onToggle={toggleRegion}
        onShowAll={showAll}
        onHideAll={hideAll}
      />

      {!boundsReady && <div className="state-loading">Calculando periodo del catálogo...</div>}
      {boundsFailed && (
        <div className="state-error">
          No se pudo obtener el rango de fechas de la API. Comprueba la conexión.
        </div>
      )}
      {aggResult?.error && !aggLoading && <div className="state-error">{aggResult.error}</div>}

      <WorldMap
        origins={visibleOrigins}
        activeRegions={activeRegions}
        selectedOriginId={selectedCluster?.id ?? null}
        onSelectCluster={handleSelectCluster}
        yearRange={effectiveRange}
        loading={aggLoading}
      />

      {selectedCluster && effectiveRange && (
        <OriginArtworksPanel
          cluster={selectedCluster}
          yearRange={effectiveRange}
          artworks={detailResult?.data?.artworks ?? []}
          pagination={detailResult?.data?.pagination ?? null}
          sort={detailSort}
          loading={detailLoading}
          error={!detailLoading ? detailResult?.error : undefined}
          onSortChange={(nextSort) => {
            setDetailSort(nextSort);
            setDetailPage(1);
          }}
          onPageChange={setDetailPage}
          onSelectArtwork={setSelectedArtwork}
          onClose={() => setSelectedCluster(null)}
        />
      )}

      {selectedArtwork && (
        <ArtworkDetailModal artwork={selectedArtwork} onClose={() => setSelectedArtwork(null)} />
      )}
    </section>
  );
}