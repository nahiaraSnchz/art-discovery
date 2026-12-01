/**
 * @file useCatalogBounds.ts
 * @description Hook compartido por el mapa y el catálogo para obtener los límites
 * reales de años (primera y última obra) de la API para una consulta dada.
 * @module hooks/useCatalogBounds
 */

import { useEffect, useState } from 'react';
import { fetchCatalogYearBounds } from '@/services/artService';
import type { YearBounds } from '@/utils/yearRange';

interface BoundsState {
  query: string;
  bounds: YearBounds | null;
  failed: boolean;
}

export function useCatalogBounds(query: string) {
  const [state, setState] = useState<BoundsState | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    fetchCatalogYearBounds(query, controller.signal)
      .then((bounds) => {
        if (!controller.signal.aborted) {
          setState({ query, bounds, failed: false });
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setState({ query, bounds: null, failed: true });
        }
      });

    return () => controller.abort();
  }, [query]);

  const ready = state?.query === query;
  return {
    bounds: ready ? state.bounds : null,
    ready,
    failed: ready ? state.failed : false,
  };
}
