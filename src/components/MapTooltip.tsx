/**
 * @file MapTooltip.tsx
 * @description Tarjeta informativa presentacional de un nodo del mapa. El posicionamiento lo
 * aplica el contenedor mediante `ref` (se actualiza en cada fotograma sin re-renderizar).
 * @module components/MapTooltip
 */

import type { Ref } from 'react';
import type { OriginCluster } from '@/utils/originClusters';
import { REGIONS } from '@/utils/regions';

interface MapTooltipProps {
  cluster: OriginCluster | null;
  ref?: Ref<HTMLElement>;
}

export function MapTooltip({ cluster, ref }: MapTooltipProps) {
  return (
    <aside
      ref={ref}
      className={`world-map__tooltip ${cluster ? 'world-map__tooltip--visible' : ''}`}
      aria-live="polite"
    >
      {cluster && (
        <div className="world-map__tooltip-body">
          <span className="world-map__tooltip-region">{REGIONS[cluster.region].name}</span>
          <h3 className="world-map__tooltip-title">{cluster.label}</h3>
          <p className="world-map__tooltip-count">
            {cluster.count.toLocaleString('es-ES')} {cluster.count === 1 ? 'obra' : 'obras'}
          </p>
          <p className="world-map__tooltip-hint">
            Haz clic para explorar
            {cluster.originCount > 1 ? ' · Zoom para separar' : ''}
          </p>
        </div>
      )}
    </aside>
  );
}
