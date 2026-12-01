/**
 * @file YearRangeSlider.tsx
 * @description Filtro de periodo compartido por el mapa y el catálogo.
 * Muestra la primera y la última obra disponibles, un doble deslizador y
 * campos numéricos para fijar años exactos.
 * @module components/YearRangeSlider
 */

import { useState, type CSSProperties, type KeyboardEvent } from 'react';
import './YearRangeSlider.css';
import {
  formatYear,
  getFullYearRange,
  isFullYearRange,
  normalizeYearRange,
  type YearBounds,
  type YearRange,
} from '@/utils/yearRange';

export interface YearRangeSliderProps {
  bounds: YearBounds;
  value: YearRange;
  onChange: (range: YearRange) => void;
  idPrefix: string;
  /** Texto opcional con el número de obras que pasan el filtro. */
  resultLabel?: string;
}

interface RangeStyle extends CSSProperties {
  '--range-start': number;
  '--range-end': number;
}

interface YearInputProps {
  id: string;
  label: string;
  value: number;
  bounds: YearBounds;
  onCommit: (year: number) => void;
}

/**
 * Campo numérico con borrador local: el valor solo se aplica al pulsar Enter
 * o al salir del campo, para no recortar el año mientras se escribe.
 */
function YearInput({ id, label, value, bounds, onCommit }: YearInputProps) {
  const [draft, setDraft] = useState<string | null>(null);

  const commit = () => {
    if (draft === null) return;
    const year = Number(draft);
    if (draft.trim() !== '' && Number.isFinite(year)) {
      onCommit(Math.round(year));
    }
    setDraft(null);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') commit();
    if (event.key === 'Escape') setDraft(null);
  };

  return (
    <label className="year-range-slider__field" htmlFor={id}>
      <span>{label}</span>
      <input
        id={id}
        type="number"
        inputMode="numeric"
        step={1}
        min={bounds.min}
        max={bounds.max}
        value={draft ?? String(value)}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={handleKeyDown}
        title="Usa números negativos para años antes de Cristo"
      />
    </label>
  );
}

export function YearRangeSlider({
  bounds,
  value,
  onChange,
  idPrefix,
  resultLabel,
}: YearRangeSliderProps) {
  const safeMin = Number.isFinite(bounds.min) ? bounds.min : 0;
  const safeMax = Number.isFinite(bounds.max) ? Math.max(bounds.max, safeMin) : safeMin;
  const safeBounds: YearBounds = { min: safeMin, max: safeMax };
  const { start: safeStart, end: safeEnd } = normalizeYearRange(value, safeBounds);
  const span = Math.max(safeMax - safeMin, 1);
  const isFiltered = !isFullYearRange({ start: safeStart, end: safeEnd }, safeBounds);

  // Si ambos tiradores coinciden, el de inicio se pone delante cuando están en la
  // mitad derecha para que siempre se pueda volver a separar arrastrando.
  const startOnTop = safeStart === safeEnd && safeStart - safeMin > span / 2;

  const emit = (range: YearRange) => onChange(normalizeYearRange(range, safeBounds));
  const changeStart = (year: number) => emit({ start: year, end: Math.max(year, safeEnd) });
  const changeEnd = (year: number) => emit({ start: Math.min(year, safeStart), end: year });

  return (
    <div
      className="year-range-slider"
      style={
        {
          '--range-start': (safeStart - safeMin) / span,
          '--range-end': (safeEnd - safeMin) / span,
        } as RangeStyle
      }
    >
      <div className="year-range-slider__heading">
        <span>Filtrar por periodo</span>
        <strong>
          {formatYear(safeStart)} – {formatYear(safeEnd)}
        </strong>
      </div>

      <div className="year-range-slider__fields">
        <YearInput
          id={`${idPrefix}-start-input`}
          label="Desde"
          value={safeStart}
          bounds={safeBounds}
          onCommit={changeStart}
        />
        <YearInput
          id={`${idPrefix}-end-input`}
          label="Hasta"
          value={safeEnd}
          bounds={safeBounds}
          onCommit={changeEnd}
        />
        <button
          type="button"
          className="year-range-slider__reset"
          onClick={() => onChange(getFullYearRange(safeBounds))}
          disabled={!isFiltered}
        >
          Restablecer
        </button>
      </div>

      <div className="year-range-slider__control">
        <div className="year-range-slider__track" aria-hidden="true" />
        <div className="year-range-slider__fill" aria-hidden="true" />
        <input
          id={`${idPrefix}-start`}
          type="range"
          className={startOnTop ? 'year-range-slider__thumb--front' : undefined}
          min={safeMin}
          max={safeMax}
          step={1}
          value={safeStart}
          onChange={(event) => changeStart(Number(event.target.value))}
          aria-label="Año de inicio del periodo"
          aria-valuetext={formatYear(safeStart)}
        />
        <input
          id={`${idPrefix}-end`}
          type="range"
          min={safeMin}
          max={safeMax}
          step={1}
          value={safeEnd}
          onChange={(event) => changeEnd(Number(event.target.value))}
          aria-label="Año final del periodo"
          aria-valuetext={formatYear(safeEnd)}
        />
      </div>

      <div className="year-range-slider__bounds">
        <span>Primera obra: {formatYear(safeMin)}</span>
        {resultLabel && <span className="year-range-slider__result">{resultLabel}</span>}
        <span>Última obra: {formatYear(safeMax)}</span>
      </div>
    </div>
  );
}
