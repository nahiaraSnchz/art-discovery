/**
 * @file useActiveRegions.ts
 * @description Estado controlado de continentes activos: única fuente de verdad de la selección.
 * Cada acción calcula el siguiente conjunto con funciones puras y avisa al llamador con
 * `onChange` para que pueda reaccionar de forma síncrona (p. ej. cerrar el panel de detalle).
 * @module hooks/useActiveRegions
 */

import { useCallback, useState } from 'react';
import type { ActiveRegions } from '@/types/map';
import {
  createAllActiveRegions,
  createNoActiveRegions,
  toggleRegion as toggleRegionIn,
} from '@/utils/regionFilter';
import type { RegionId } from '@/utils/regions';

export interface UseActiveRegionsResult {
  activeRegions: ActiveRegions;
  toggleRegion: (id: RegionId) => void;
  showAll: () => void;
  hideAll: () => void;
}

/**
 * @param onChange Se invoca con el nuevo conjunto justo después de cada cambio.
 */
export function useActiveRegions(
  onChange?: (next: ActiveRegions) => void
): UseActiveRegionsResult {
  const [activeRegions, setActiveRegions] = useState<ActiveRegions>(createAllActiveRegions);

  const apply = useCallback(
    (next: ActiveRegions) => {
      setActiveRegions(next);
      onChange?.(next);
    },
    [onChange]
  );

  const toggleRegion = useCallback(
    (id: RegionId) => apply(toggleRegionIn(activeRegions, id)),
    [apply, activeRegions]
  );
  const showAll = useCallback(() => apply(createAllActiveRegions()), [apply]);
  const hideAll = useCallback(() => apply(createNoActiveRegions()), [apply]);

  return { activeRegions, toggleRegion, showAll, hideAll };
}
