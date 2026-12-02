/**
 * @file useClimateYear.ts
 * @description Año climático seleccionado, acotado al periodo del filtro. Es un estado derivado
 * puro: sin selección explícita sigue a `yearRange.end` (o `MAX_PLAUSIBLE_YEAR`).
 * @module hooks/useClimateYear
 */

import { useState } from 'react';
import { MAX_PLAUSIBLE_YEAR, type YearRange } from '@/utils/yearRange';

export interface UseClimateYearResult {
  minYear: number;
  maxYear: number;
  /** Año efectivo, siempre dentro de `[minYear, maxYear]`. */
  activeYear: number;
  isSingleYear: boolean;
  setClimateYear: (year: number) => void;
}

export function useClimateYear(yearRange: YearRange | null): UseClimateYearResult {
  const [climateYear, setClimateYear] = useState<number | null>(null);

  const minYear = yearRange
    ? Math.round(Math.min(yearRange.start, yearRange.end))
    : MAX_PLAUSIBLE_YEAR;
  const maxYear = yearRange
    ? Math.round(Math.max(yearRange.start, yearRange.end))
    : MAX_PLAUSIBLE_YEAR;

  const activeYear = Math.min(maxYear, Math.max(minYear, climateYear ?? maxYear));

  return { minYear, maxYear, activeYear, isSingleYear: minYear === maxYear, setClimateYear };
}
