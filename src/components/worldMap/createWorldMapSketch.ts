/**
 * @file createWorldMapSketch.ts
 * @description Fábrica del sketch de p5.js del mapa: orquesta las capas (geografía → clima →
 * constelación → HUD), la cámara y la interacción. No contiene estado de React ni peticiones
 * HTTP: recibe el estado vivo mediante `getState` y notifica con callbacks.
 * @module components/worldMap/createWorldMapSketch
 */

import type p5 from 'p5';
import type { AggregatedOrigin } from '@/data/placeCoordinates';
import type { ActiveRegions, MapProjection } from '@/types/map';
import { buildConstellationLinks, findClusterAt } from '@/utils/constellation';
import { createClimateLayer, type ClimateLayer } from '@/utils/climateLayer';
import { createContinentGeometry, type ContinentGeometry } from '@/utils/continentGeometry';
import {
  IDENTITY_CAMERA,
  clampCamera,
  panCamera,
  screenToWorld,
  worldToScreen,
  zoomCameraAt,
  type MapCamera,
} from '@/utils/mapCamera';
import { createEquirectangularProjection } from '@/utils/mapProjection';
import { clusterOriginsByZoom, type OriginCluster } from '@/utils/originClusters';
import { drawClusterNodes, drawConstellationLinks } from './drawConstellation';
import { drawContinentShapes, drawGraticule } from './drawGeography';

/** Estado externo (React) que el sketch lee en cada fotograma. */
export interface WorldMapLiveState {
  /** Orígenes ya filtrados por continentes activos. */
  origins: ReadonlyArray<AggregatedOrigin>;
  activeRegions: ActiveRegions;
  selectedOriginId: string | null;
  climateMode: boolean;
  climateYear: number;
}

/** Información de un nodo bajo el cursor. */
export interface HoverInfo {
  cluster: OriginCluster;
  screenX: number;
  screenY: number;
  canvasWidth: number;
  canvasHeight: number;
}

export interface WorldMapSketchDeps {
  container: HTMLElement;
  /** Se aborta al desmontar: el sketch deja de dibujar y libera recursos. */
  signal: AbortSignal;
  getState: () => WorldMapLiveState;
  onSelectCluster: (cluster: OriginCluster) => void;
  /** Solo cuando cambia el nodo (o sus datos) bajo el cursor. */
  onHoverChange: (cluster: OriginCluster | null) => void;
  /** En cada fotograma con un nodo bajo el cursor (para anclar la tarjeta). */
  onHoverMove: (info: HoverInfo) => void;
}

export interface WorldMapSketch {
  sketch: (p: p5) => void;
  /** Ajusta el lienzo al contenedor (tras cambios de layout). */
  syncSize: () => void;
}

const MIN_CANVAS_WIDTH = 280;
const CLICK_TOLERANCE_PX = 5;

export function createWorldMapSketch(deps: WorldMapSketchDeps): WorldMapSketch {
  const { container, signal, getState, onSelectCluster, onHoverChange, onHoverMove } = deps;

  let isCanvasReady = false;
  let syncSize: () => void = () => {};

  const getTargetCanvasSize = () => {
    const width = Math.max(MIN_CANVAS_WIDTH, Math.floor(container.clientWidth));
    const idealHeight = Math.round(width * 0.48);
    const docTop = container.getBoundingClientRect().top + window.scrollY;
    const availableHeight = Math.floor(window.innerHeight - docTop - 16);
    const minHeight = Math.min(240, idealHeight);
    const height = Math.max(minHeight, Math.min(idealHeight, availableHeight));
    return { width, height };
  };

  const sketch = (p: p5) => {
    let camera: MapCamera = IDENTITY_CAMERA;
    let climateLayer: ClimateLayer | null = null;
    let projection: MapProjection | null = null;
    let geometry: ContinentGeometry | null = null;
    let latestClusters: OriginCluster[] = [];
    let currentHoverKey: string | null = null;
    let pressPos: { x: number; y: number } | null = null;

    /** Proyección y geometría compartidas por todas las capas; se recrean al cambiar el tamaño. */
    const ensureSpace = () => {
      if (!projection || projection.width !== p.width || projection.height !== p.height) {
        projection = createEquirectangularProjection(p.width, p.height);
        geometry = createContinentGeometry(projection);
      }
      return { projection, geometry: geometry as ContinentGeometry };
    };

    const isMouseInside = () =>
      p.mouseX >= 0 && p.mouseX <= p.width && p.mouseY >= 0 && p.mouseY <= p.height;

    const drawHud = (state: WorldMapLiveState) => {
      p.noStroke();
      p.textFont('sans-serif');
      p.textSize(11);
      p.textStyle(p.NORMAL);

      const y = p.height - 18;
      const zoomHint =
        camera.zoom > 1
          ? `Zoom ${camera.zoom.toFixed(1)}x · Clic en un nodo: explorar · Doble clic: centrar`
          : 'Clic en un nodo: explorar · Rueda: zoom · Arrastrar: mover';
      p.fill(120, 128, 140);
      p.textAlign(p.RIGHT, p.BASELINE);
      p.text(zoomHint, p.width - 20, y);

      if (state.activeRegions.size === 0) {
        p.fill(156, 163, 175);
        p.textSize(14);
        p.textAlign(p.CENTER, p.CENTER);
        p.text('Activa al menos un continente para ver el mapa', p.width / 2, p.height / 2);
      }
      p.textAlign(p.LEFT, p.BASELINE);
    };

    syncSize = () => {
      if (!isCanvasReady || signal.aborted) return;
      const { width, height } = getTargetCanvasSize();
      if (width === p.width && height === p.height) return;
      p.resizeCanvas(width, height);
      camera = clampCamera(camera, width, height);
    };

    p.setup = () => {
      if (signal.aborted) {
        p.remove();
        return;
      }
      container.replaceChildren();
      const { width, height } = getTargetCanvasSize();
      p.createCanvas(width, height);
      p.noiseSeed(7);
      climateLayer = createClimateLayer((x, y) => p.noise(x, y));
      signal.addEventListener('abort', () => climateLayer?.dispose(), { once: true });
      isCanvasReady = true;
    };

    p.draw = () => {
      if (signal.aborted) return;

      const state = getState();
      const space = ensureSpace();
      const ctx = p.drawingContext as CanvasRenderingContext2D;

      p.background(13, 15, 18);

      const world = screenToWorld(camera, p.mouseX, p.mouseY);
      const clusters = clusterOriginsByZoom(state.origins, space.projection, camera.zoom);
      latestClusters = clusters;

      const hovered = isMouseInside() ? findClusterAt(clusters, world.x, world.y, camera.zoom) : null;

      ctx.save();
      ctx.translate(camera.offsetX, camera.offsetY);
      ctx.scale(camera.zoom, camera.zoom);

      drawGraticule(ctx, space.projection, camera.zoom);

      if (state.climateMode && state.activeRegions.size > 0) {
        climateLayer?.draw(ctx, {
          projection: space.projection,
          year: state.climateYear,
          mask: space.geometry.getMask(state.activeRegions),
        });
      }
      drawContinentShapes(ctx, space.geometry, state.activeRegions, {
        zoom: camera.zoom,
        climateMode: state.climateMode,
      });

      drawConstellationLinks(ctx, buildConstellationLinks(clusters), {
        zoom: camera.zoom,
        climateMode: state.climateMode,
      });
      drawClusterNodes(ctx, clusters, {
        zoom: camera.zoom,
        climateMode: state.climateMode,
        hoveredId: hovered?.id ?? null,
        selectedId: state.selectedOriginId,
      });

      ctx.restore();

      drawHud(state);

      if (hovered) {
        p.cursor('pointer');
        const screen = worldToScreen(camera, hovered.x, hovered.y);
        onHoverMove({
          cluster: hovered,
          screenX: screen.x,
          screenY: screen.y,
          canvasWidth: p.width,
          canvasHeight: p.height,
        });

        const hoverKey = `${hovered.id}:${hovered.count}:${hovered.originCount}`;
        if (currentHoverKey !== hoverKey) {
          currentHoverKey = hoverKey;
          onHoverChange(hovered);
        }
      } else {
        p.cursor(camera.zoom > 1 ? 'grab' : 'default');
        if (currentHoverKey !== null) {
          currentHoverKey = null;
          onHoverChange(null);
        }
      }
    };

    p.mousePressed = () => {
      pressPos = isMouseInside() ? { x: p.mouseX, y: p.mouseY } : null;
    };

    p.mouseReleased = () => {
      if (!pressPos || !isMouseInside()) {
        pressPos = null;
        return;
      }
      const moved = p.dist(pressPos.x, pressPos.y, p.mouseX, p.mouseY);
      pressPos = null;
      if (moved >= CLICK_TOLERANCE_PX) return;

      const world = screenToWorld(camera, p.mouseX, p.mouseY);
      const clicked = findClusterAt(latestClusters, world.x, world.y, camera.zoom);
      if (clicked) onSelectCluster(clicked);
    };

    p.mouseWheel = (event?: object) => {
      if (!isMouseInside()) return;
      const delta = (event as WheelEvent | undefined)?.deltaY ?? 0;
      const factor = delta < 0 ? 1.18 : 0.85;
      camera = zoomCameraAt(camera, factor, p.mouseX, p.mouseY, p.width, p.height);
      return false;
    };

    p.mouseDragged = () => {
      if (!isMouseInside() || camera.zoom <= 1) return;
      camera = panCamera(camera, p.mouseX - p.pmouseX, p.mouseY - p.pmouseY, p.width, p.height);
    };

    p.doubleClicked = () => {
      if (!isMouseInside()) return;
      camera = IDENTITY_CAMERA;
    };

    p.windowResized = () => syncSize();
  };

  return { sketch, syncSize: () => syncSize() };
}
