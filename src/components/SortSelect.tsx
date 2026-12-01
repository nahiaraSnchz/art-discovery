/**
 * @file SortSelect.tsx
 * @description Selector para ordenar el catálogo por relevancia o por fecha.
 * @module components/SortSelect
 */

import type { CatalogSort } from '@/services/artService';
import './SortSelect.css';

interface SortSelectProps {
  value: CatalogSort;
  onChange: (value: CatalogSort) => void;
  id?: string;
}

const SORT_OPTIONS: ReadonlyArray<{ value: CatalogSort; label: string }> = [
  { value: 'relevance', label: 'Relevancia' },
  { value: 'date-asc', label: 'Fecha: más antiguas primero' },
  { value: 'date-desc', label: 'Fecha: más recientes primero' },
];

function isCatalogSort(value: string): value is CatalogSort {
  return SORT_OPTIONS.some((option) => option.value === value);
}

export function SortSelect({ value, onChange, id = 'catalog-sort' }: SortSelectProps) {
  return (
    <label className="sort-select" htmlFor={id}>
      <span>Ordenar por</span>
      <select
        id={id}
        value={value}
        onChange={(event) => {
          if (isCatalogSort(event.target.value)) onChange(event.target.value);
        }}
      >
        {SORT_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
