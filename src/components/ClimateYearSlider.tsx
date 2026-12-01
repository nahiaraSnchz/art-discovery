/**
 * @file ClimateYearSlider.tsx
 * @description Control deslizante presentacional de un único tirador para explorar el año
 * climático dentro de los límites actuales del filtro de periodo.
 * @module components/ClimateYearSlider
 */

import type { CSSProperties } from 'react';
import { formatHistoricalYear, type ClimateStats } from '@/utils/climateModel';
import './ClimateYearSlider.css';

export interface ClimateYearSliderProps {
  min: number;
  max: number;
  value: number;
  onChange: (year: number) => void;
  disabled?: boolean;
  stats: ClimateStats;
}

interface ClimateSliderStyle extends CSSProperties {
  '--climate-progress': number;
}

/** Calcula un paso fluido y preciso según la amplitud del periodo filtrado. */
function getClimateStep(span: number): number {
  if (span <= 250) return 1;
  if (span <= 1000) return 5;
  if (span <= 3000) return 10;
  return 25;
}

export function ClimateYearSlider({
  min,
  max,
  value,
  onChange,
  disabled = false,
  stats,
}: ClimateYearSliderProps) {
  const safeMin = Number.isFinite(min) ? Math.round(min) : 0;
  const safeMax = Number.isFinite(max) ? Math.max(Math.round(max), safeMin) : safeMin;
  const isSingleYear = safeMin >= safeMax;
  const isDisabled = disabled || isSingleYear;
  const clampedValue = Math.min(safeMax, Math.max(safeMin, Math.round(value)));
  const span = safeMax - safeMin;
  const step = getClimateStep(span);
  const progress = span > 0 ? (clampedValue - safeMin) / span : 0.5;
  const lastAlignedStep = safeMin + Math.floor(span / step) * step;

  const formattedMin = formatHistoricalYear(safeMin);
  const formattedMax = formatHistoricalYear(safeMax);
  const formattedActiveYear = formatHistoricalYear(clampedValue);

  const handleRangeChange = (rawValue: number) => {
    if (isDisabled || !Number.isFinite(rawValue)) return;
    // Garantiza alcanzar exactamente `max` en el extremo derecho aunque `span` no sea múltiplo de `step`.
    const resolved =
      rawValue === lastAlignedStep && lastAlignedStep < safeMax ? safeMax : rawValue;
    onChange(Math.min(safeMax, Math.max(safeMin, Math.round(resolved))));
  };

  return (
    <div
      className={`climate-year-slider ${isDisabled ? 'climate-year-slider--disabled' : ''}`}
      style={{ '--climate-progress': progress } as ClimateSliderStyle}
    >
      <div className="climate-year-slider__header" aria-live="polite">
        <div className="climate-year-slider__title-group">
          <span className="climate-year-slider__label">Línea temporal climática</span>
          <strong className="climate-year-slider__active-year">{formattedActiveYear}</strong>
        </div>

        <div className="climate-year-slider__badges">
          <span className="climate-year-slider__era">{stats.eraLabel}</span>
          <span
            className={`climate-year-slider__anomaly ${
              stats.isWarm ? 'climate-year-slider__anomaly--warm' : ''
            }`}
          >
            {stats.anomalyLabel}
          </span>
        </div>
      </div>

      <div className="climate-year-slider__range-row">
        {!isSingleYear && (
          <span className="climate-year-slider__bound climate-year-slider__bound--min">
            {formattedMin}
          </span>
        )}

        <div className="climate-year-slider__control">
          <div className="climate-year-slider__track" aria-hidden="true" />
          <div className="climate-year-slider__fill" aria-hidden="true" />
          <input
            type="range"
            className="climate-year-slider__input"
            min={safeMin}
            max={safeMax}
            step={step}
            value={clampedValue}
            disabled={isDisabled}
            onChange={(event) => handleRangeChange(Number(event.target.value))}
            aria-label="Explorar evolución climática por año dentro del periodo seleccionado"
            aria-valuemin={safeMin}
            aria-valuemax={safeMax}
            aria-valuenow={clampedValue}
            aria-valuetext={`${formattedActiveYear}, ${stats.eraLabel} (${stats.anomalyLabel})`}
          />
        </div>

        {isSingleYear ? (
          <span className="climate-year-slider__single-year">
            Año único: {formattedActiveYear}
          </span>
        ) : (
          <span className="climate-year-slider__bound climate-year-slider__bound--max">
            {formattedMax}
          </span>
        )}
      </div>
    </div>
  );
}
