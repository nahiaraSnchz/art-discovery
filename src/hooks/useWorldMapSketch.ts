/**
 * @file useWorldMapSketch.ts
 * @description Ciclo de vida de p5.js: crea el sketch una sola vez, observa el tamaño del
 * contenedor y lo destruye al desmontar. El estado de React llega por ref (sin reiniciar p5).
 * @module hooks/useWorldMapSketch
 */

import { useCallback, useEffect, useRef, type RefObject } from 'react';
import p5 from 'p5';
import {
  createWorldMapSketch,
  type HoverInfo,
  type WorldMapLiveState,
} from '@/components/worldMap/createWorldMapSketch';
import { useLatestRef } from '@/hooks/useLatestRef';
import type { OriginCluster } from '@/utils/originClusters';

export interface WorldMapSketchHandlers {
  onSelectCluster: (cluster: OriginCluster) => void;
  onHoverChange: (cluster: OriginCluster | null) => void;
  onHoverMove: (info: HoverInfo) => void;
}

interface UseWorldMapSketchOptions {
  containerRef: RefObject<HTMLDivElement | null>;
  stateRef: RefObject<WorldMapLiveState>;
  handlers: WorldMapSketchHandlers;
}

/** @returns `syncSize` estable para reajustar el lienzo tras cambios de layout. */
export function useWorldMapSketch({ containerRef, stateRef, handlers }: UseWorldMapSketchOptions) {
  const handlersRef = useLatestRef(handlers);
  const syncRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    container.replaceChildren();
    const controller = new AbortController();

    const world = createWorldMapSketch({
      container,
      signal: controller.signal,
      getState: () => stateRef.current,
      onSelectCluster: (cluster) => handlersRef.current.onSelectCluster(cluster),
      onHoverChange: (cluster) => handlersRef.current.onHoverChange(cluster),
      onHoverMove: (info) => handlersRef.current.onHoverMove(info),
    });
    syncRef.current = world.syncSize;

    const p5Instance = new p5(world.sketch, container);
    const resizeObserver = new ResizeObserver(() => world.syncSize());
    resizeObserver.observe(container);
    const handleWindowResize = () => world.syncSize();
    window.addEventListener('resize', handleWindowResize);

    return () => {
      controller.abort();
      syncRef.current = null;
      resizeObserver.disconnect();
      window.removeEventListener('resize', handleWindowResize);
      p5Instance.remove();
      container.replaceChildren();
    };
  }, [containerRef, stateRef, handlersRef]);

  return useCallback(() => syncRef.current?.(), []);
}
