/**
 * @file RegionFilterBar.tsx
 * @description Barra presentacional de chips para activar/desactivar continentes. Actúa también
 * como leyenda cromática del mapa. No guarda estado: todo llega por props tipadas.
 * @module components/RegionFilterBar
 */

import type { CSSProperties } from 'react';
import { CONTINENT_LIST } from '@/data/continentRegistry';
import type { ActiveRegions } from '@/types/map';
import { areAllRegionsActive } from '@/utils/regionFilter';
import type { RegionId } from '@/utils/regions';
import './RegionFilterBar.css';

interface RegionFilterBarProps {
  activeRegions: ActiveRegions;
  /** Obras por continente (sin filtrar) para mostrar su peso en cada chip. */
  artworkCounts: Readonly<Record<RegionId, number>>;
  onToggle: (id: RegionId) => void;
  onShowAll: () => void;
  onHideAll: () => void;
  disabled?: boolean;
}

export function RegionFilterBar({
  activeRegions,
  artworkCounts,
  onToggle,
  onShowAll,
  onHideAll,
  disabled = false,
}: RegionFilterBarProps) {
  const allActive = areAllRegionsActive(activeRegions);
  const noneActive = activeRegions.size === 0;

  return (
    <div className="region-filter" role="group" aria-label="Filtrar el mapa por continente">
      <span className="region-filter__label">Continentes</span>

      <ul className="region-filter__list">
        {CONTINENT_LIST.map((continent) => {
          const isActive = activeRegions.has(continent.id);
          const [r, g, b] = continent.rgb;
          return (
            <li key={continent.id}>
              <button
                type="button"
                className={`region-filter__chip ${isActive ? 'region-filter__chip--active' : ''}`}
                style={{ '--chip-rgb': `${r}, ${g}, ${b}` } as CSSProperties}
                aria-pressed={isActive}
                disabled={disabled}
                onClick={() => onToggle(continent.id)}
              >
                <span className="region-filter__dot" aria-hidden="true" />
                <span className="region-filter__name">{continent.name}</span>
                <span className="region-filter__count">
                  {artworkCounts[continent.id].toLocaleString('es-ES')}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <div className="region-filter__actions">
        <button
          type="button"
          className="region-filter__action"
          onClick={onShowAll}
          disabled={disabled || allActive}
        >
          Mostrar todos
        </button>
        <button
          type="button"
          className="region-filter__action"
          onClick={onHideAll}
          disabled={disabled || noneActive}
        >
          Ocultar todos
        </button>
      </div>
    </div>
  );
}
