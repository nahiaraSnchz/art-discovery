/**
 * @file WorldMap.tsx
 * @description Mapa mundi tipo constelación con capa paleoclimática. Componente de composición:
 * enlaza el estado de React (modo y año climático, tooltip) con el sketch de p5.js, que se
 * encarga del dibujo por capas. No realiza peticiones HTTP ni conoce la geometría de continentes.
 * @module components/WorldMap
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import type { AggregatedOrigin } from '@/data/placeCoordinates';
import type { ActiveRegions } from '@/types/map';
import { ClimateBiomeLegend } from '@/components/ClimateBiomeLegend';
import { ClimateYearSlider } from '@/components/ClimateYearSlider';
import { MapTooltip } from '@/components/MapTooltip';
import type { HoverInfo, WorldMapLiveState } from '@/components/worldMap/createWorldMapSketch';
import { useClimateYear } from '@/hooks/useClimateYear';
import { useLatestRef } from '@/hooks/useLatestRef';
import { useWorldMapSketch } from '@/hooks/useWorldMapSketch';
import { getClimateStats } from '@/utils/climateModel';
import type { OriginCluster } from '@/utils/originClusters';
import { REGIONS } from '@/utils/regions';
import { computeTooltipPlacement } from '@/utils/tooltipPlacement';
import type { YearRange } from '@/utils/yearRange';
import './WorldMap.css';

interface WorldMapProps {
  /** Orígenes ya filtrados por los continentes activos. */
  origins: ReadonlyArray<AggregatedOrigin>;
  /** Continentes visibles (siluetas y clima). */
  activeRegions: ActiveRegions;
  selectedOriginId: string | null;
  onSelectCluster: (cluster: OriginCluster) => void;
  yearRange?: YearRange | null;
  loading?: boolean;
}

export function WorldMap({
  origins,
  activeRegions,
  selectedOriginId,
  onSelectCluster,
  yearRange = null,
  loading = false,
}: WorldMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const tooltipRef = useRef<HTMLElement>(null);

  const [climateMode, setClimateMode] = useState<boolean>(true);
  const [hoveredCluster, setHoveredCluster] = useState<OriginCluster | null>(null);
  const { minYear, maxYear, activeYear, isSingleYear, setClimateYear } = useClimateYear(yearRange);

  const stateRef = useLatestRef<WorldMapLiveState>({
    origins,
    activeRegions,
    selectedOriginId,
    climateMode,
    climateYear: activeYear,
  });

  const handleHoverMove = useCallback(({ cluster, screenX, screenY, canvasWidth, canvasHeight }: HoverInfo) => {
    const tooltip = tooltipRef.current;
    if (!tooltip) return;
    const { x, y } = computeTooltipPlacement(screenX, screenY, canvasWidth, canvasHeight);
    const [r, g, b] = REGIONS[cluster.region].rgb;
    tooltip.style.transform = `translate(${x}px, ${y}px)`;
    tooltip.style.setProperty('--tooltip-accent', `rgba(${r}, ${g}, ${b}, 0.8)`);
  }, []);

  const syncSize = useWorldMapSketch({
    containerRef,
    stateRef,
    handlers: {
      onSelectCluster,
      onHoverChange: setHoveredCluster,
      onHoverMove: handleHoverMove,
    },
  });

  // La barra de clima y el slider cambian el alto disponible para el lienzo.
  const hasYearRange = yearRange !== null;
  useEffect(() => {
    syncSize();
  }, [climateMode, hasYearRange, syncSize]);

  return (
    <div className="world-map">
      {climateMode && (
        <ClimateYearSlider
          min={minYear}
          max={maxYear}
          value={activeYear}
          onChange={setClimateYear}
          disabled={isSingleYear}
          stats={getClimateStats(activeYear)}
        />
      )}

      <div className="world-map__stage">
        <div className="world-map__overlay-bar">
          {climateMode && <ClimateBiomeLegend />}

          <button
            type="button"
            className={`world-map__mode-toggle ${
              climateMode ? 'world-map__mode-toggle--active' : ''
            }`}
            onClick={() => setClimateMode((prev) => !prev)}
          >
            {climateMode ? 'Vista climática: ON' : 'Vista climática: OFF'}
          </button>
        </div>

        <div
          ref={containerRef}
          className={`world-map__canvas ${loading ? 'world-map__canvas--loading' : ''}`}
        />

        <MapTooltip ref={tooltipRef} cluster={hoveredCluster} />
      </div>
    </div>
  );
}
