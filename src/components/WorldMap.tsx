/**
 * @file WorldMap.tsx
 * @description Mapa mundi tipo constelación con capa paleoclimática y agrupación adaptativa al zoom.
 * Mantiene la lógica HTTP y de estado fuera del lienzo de p5.js.
 * @module components/WorldMap
 */

import { useEffect, useRef, useState } from 'react';
import p5 from 'p5';
import { CONTINENTS } from '@/data/worldContinents';
import type { AggregatedOrigin } from '@/data/placeCoordinates';
import {
  clusterOriginsByZoom,
  getClusterRadius,
  projectLatLng,
  type OriginCluster,
} from '@/utils/originClusters';
import { LEGEND_REGIONS, REGIONS } from '@/utils/regions';
import { CLIMATE_BIOME_LEGEND, getBiomeRgb, getClimateStats } from '@/utils/climateModel';
import { MAX_PLAUSIBLE_YEAR, type YearRange } from '@/utils/yearRange';
import { ClimateYearSlider } from '@/components/ClimateYearSlider';
import './WorldMap.css';

interface WorldMapProps {
  origins: ReadonlyArray<AggregatedOrigin>;
  selectedOriginId: string | null;
  onSelectCluster: (cluster: OriginCluster) => void;
  yearRange?: YearRange | null;
  loading?: boolean;
}

const CLIMATE_CELL_SIZE = 7;

interface ClimateNoiseCache {
  width: number;
  height: number;
  cols: number;
  rows: number;
  /** Ruido Perlin normalizado [0..1] precalculado por celda (`col * rows + row`). */
  noise: Float32Array;
  /** Longitud proyectada para cada columna de la rejilla. */
  lngByCol: Float32Array;
  /** Latitud proyectada para cada fila de la rejilla. */
  latByRow: Float32Array;
  /** Contorno combinado de continentes para recortar el búfer sin recalcular vértices. */
  continentPath: Path2D;
}

function buildContinentPath(width: number, height: number): Path2D {
  const path = new Path2D();
  for (const continent of CONTINENTS) {
    continent.forEach(([lng, lat], idx) => {
      const point = projectLatLng(lat, lng, width, height);
      if (idx === 0) {
        path.moveTo(point.x, point.y);
      } else {
        path.lineTo(point.x, point.y);
      }
    });
    path.closePath();
  }
  return path;
}

export function WorldMap({
  origins,
  selectedOriginId,
  onSelectCluster,
  yearRange = null,
  loading = false,
}: WorldMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const originsRef = useRef<ReadonlyArray<AggregatedOrigin>>(origins);
  const selectedIdRef = useRef<string | null>(selectedOriginId);
  const onSelectRef = useRef(onSelectCluster);
  const syncSizeRef = useRef<(() => void) | null>(null);

  const [climateMode, setClimateMode] = useState<boolean>(true);
  const climateModeRef = useRef<boolean>(climateMode);

  const minYear = yearRange
    ? Math.round(Math.min(yearRange.start, yearRange.end))
    : MAX_PLAUSIBLE_YEAR;
  const maxYear = yearRange
    ? Math.round(Math.max(yearRange.start, yearRange.end))
    : MAX_PLAUSIBLE_YEAR;
  const isSingleYear = minYear === maxYear;

  const [climateYear, setClimateYear] = useState<number | null>(null);
  // Estado derivado puro: por defecto sigue a `yearRange.end` (o `MAX_PLAUSIBLE_YEAR`) y se acota al filtro sin `useEffect`.
  const activeYear = Math.min(maxYear, Math.max(minYear, climateYear ?? maxYear));
  const activeYearRef = useRef<number>(activeYear);

  const [hoveredCluster, setHoveredCluster] = useState<OriginCluster | null>(null);

  useEffect(() => {
    originsRef.current = origins;
  }, [origins]);

  useEffect(() => {
    selectedIdRef.current = selectedOriginId;
  }, [selectedOriginId]);

  useEffect(() => {
    onSelectRef.current = onSelectCluster;
  }, [onSelectCluster]);

  useEffect(() => {
    activeYearRef.current = activeYear;
  }, [activeYear]);

  useEffect(() => {
    climateModeRef.current = climateMode;
  }, [climateMode]);

  const hasYearRange = yearRange !== null;
  useEffect(() => {
    syncSizeRef.current?.();
  }, [climateMode, hasYearRange]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    container.replaceChildren();

    let isDisposed = false;
    let isCanvasReady = false;
    let currentHoveredKey: string | null = null;
    let latestClusters: OriginCluster[] = [];
    let pressPos: { x: number; y: number } | null = null;

    const getTargetCanvasSize = () => {
      const width = Math.max(280, Math.floor(container.clientWidth));
      const idealHeight = Math.round(width * 0.48);
      const docTop = container.getBoundingClientRect().top + window.scrollY;
      const availableHeight = Math.floor(window.innerHeight - docTop - 16);
      const minHeight = Math.min(240, idealHeight);
      const height = Math.max(minHeight, Math.min(idealHeight, availableHeight));
      return { width, height };
    };

    const sketch = (p: p5) => {
      let zoom = 1;
      let offsetX = 0;
      let offsetY = 0;
      let climateBuffer: p5.Graphics | null = null;
      let climateNoiseCache: ClimateNoiseCache | null = null;
      let lastBufferKey = '';

      const clampOffsets = () => {
        const minX = p.width * (1 - zoom);
        const minY = p.height * (1 - zoom);
        offsetX = p.constrain(offsetX, minX, 0);
        offsetY = p.constrain(offsetY, minY, 0);
      };

      const isMouseInside = () =>
        p.mouseX >= 0 && p.mouseX <= p.width && p.mouseY >= 0 && p.mouseY <= p.height;

      const drawGrid = () => {
        p.stroke(255, 255, 255, 14);
        p.strokeWeight(1 / zoom);

        for (let lng = -180; lng <= 180; lng += 30) {
          const top = projectLatLng(85, lng, p.width, p.height);
          const bottom = projectLatLng(-65, lng, p.width, p.height);
          p.line(top.x, top.y, bottom.x, bottom.y);
        }

        for (let lat = -60; lat <= 60; lat += 30) {
          const left = projectLatLng(lat, -180, p.width, p.height);
          const right = projectLatLng(lat, 180, p.width, p.height);
          p.line(left.x, left.y, right.x, right.y);
        }
      };

      const ensureClimateNoiseCache = (): ClimateNoiseCache => {
        if (
          climateNoiseCache &&
          climateNoiseCache.width === p.width &&
          climateNoiseCache.height === p.height
        ) {
          return climateNoiseCache;
        }

        const cols = Math.ceil(p.width / CLIMATE_CELL_SIZE);
        const rows = Math.ceil(p.height / CLIMATE_CELL_SIZE);
        const noise = new Float32Array(cols * rows);
        const lngByCol = new Float32Array(cols);
        const latByRow = new Float32Array(rows);

        // Referencias de proyección para convertir píxeles (x, y) a coordenadas reales (lat, lng)
        const topLeft = projectLatLng(85, -180, p.width, p.height);
        const bottomRight = projectLatLng(-65, 180, p.width, p.height);

        for (let row = 0; row < rows; row++) {
          const centerY = row * CLIMATE_CELL_SIZE + CLIMATE_CELL_SIZE * 0.5;
          latByRow[row] = p.map(centerY, topLeft.y, bottomRight.y, 85, -65);
        }

        for (let col = 0; col < cols; col++) {
          const centerX = col * CLIMATE_CELL_SIZE + CLIMATE_CELL_SIZE * 0.5;
          const lng = p.map(centerX, topLeft.x, bottomRight.x, -180, 180);
          lngByCol[col] = lng;
          const colOffset = col * rows;

          for (let row = 0; row < rows; row++) {
            const lat = latByRow[row];
            const nMacro = p.noise((lng + 180) * 0.032, (85 - lat) * 0.042);
            const nDetail = p.noise((lng + 180) * 0.11 + 40, (85 - lat) * 0.12 + 40);
            const rawNoise = nMacro * 0.72 + nDetail * 0.28;
            noise[colOffset + row] = Math.min(1, Math.max(0, (rawNoise - 0.28) / 0.44));
          }
        }

        climateNoiseCache = {
          width: p.width,
          height: p.height,
          cols,
          rows,
          noise,
          lngByCol,
          latByRow,
          continentPath: buildContinentPath(p.width, p.height),
        };

        return climateNoiseCache;
      };

      const rebuildClimateBuffer = (year: number) => {
        if (p.width <= 0 || p.height <= 0) return;

        if (
          !climateBuffer ||
          climateBuffer.width !== p.width ||
          climateBuffer.height !== p.height
        ) {
          climateBuffer?.remove();
          climateBuffer = p.createGraphics(p.width, p.height);
          climateBuffer.pixelDensity(1);
        }

        const cache = ensureClimateNoiseCache();
        climateBuffer.clear();
        const gCtx = climateBuffer.drawingContext as CanvasRenderingContext2D;
        const stats = getClimateStats(year);

        gCtx.save();
        gCtx.clip(cache.continentPath);

        gCtx.strokeStyle = 'rgba(13, 15, 18, 0.28)';
        gCtx.lineWidth = 0.6;

        let lastColorKey = -1;

        for (let col = 0; col < cache.cols; col++) {
          const x = col * CLIMATE_CELL_SIZE;
          const lng = cache.lngByCol[col];
          const colOffset = col * cache.rows;

          for (let row = 0; row < cache.rows; row++) {
            const y = row * CLIMATE_CELL_SIZE;
            const lat = cache.latByRow[row];
            const n = cache.noise[colOffset + row];

            const [r, g, b] = getBiomeRgb(n, lat, lng, stats);
            const colorKey = (r << 16) | (g << 8) | b;
            if (colorKey !== lastColorKey) {
              gCtx.fillStyle = `rgb(${r}, ${g}, ${b})`;
              lastColorKey = colorKey;
            }

            gCtx.fillRect(x, y, CLIMATE_CELL_SIZE, CLIMATE_CELL_SIZE);
            gCtx.strokeRect(x, y, CLIMATE_CELL_SIZE, CLIMATE_CELL_SIZE);
          }
        }

        gCtx.restore();
      };

      const drawContinentOutlines = (strokeAlpha: number) => {
        p.noFill();
        p.stroke(115, 135, 160, strokeAlpha);
        p.strokeWeight(1.2 / zoom);

        for (const continent of CONTINENTS) {
          p.beginShape();
          for (const [lng, lat] of continent) {
            const point = projectLatLng(lat, lng, p.width, p.height);
            p.vertex(point.x, point.y);
          }
          p.endShape(p.CLOSE);
        }
      };

      const drawContinents = () => {
        if (climateModeRef.current) {
          const year = Math.round(activeYearRef.current);
          const bufferKey = `${p.width}x${p.height}:${year}`;

          if (!climateBuffer || lastBufferKey !== bufferKey) {
            rebuildClimateBuffer(year);
            lastBufferKey = bufferKey;
          }

          if (climateBuffer) {
            p.image(climateBuffer, 0, 0);
          }
          drawContinentOutlines(135);
          return;
        }

        p.fill(24, 28, 36);
        p.stroke(90, 110, 140, 100);
        p.strokeWeight(1.2 / zoom);

        for (const continent of CONTINENTS) {
          p.beginShape();
          for (const [lng, lat] of continent) {
            const point = projectLatLng(lat, lng, p.width, p.height);
            p.vertex(point.x, point.y);
          }
          p.endShape(p.CLOSE);
        }
      };

      const updateTooltipPosition = (
        screenX: number,
        screenY: number,
        rgb: [number, number, number]
      ) => {
        const tooltipEl = tooltipRef.current;
        if (!tooltipEl) return;

        const cardW = 240;
        const cardH = 110;
        const gap = 14;

        const posX =
          screenX + cardW + gap > p.width ? Math.max(10, screenX - cardW - gap) : screenX + gap;
        const posY = p.constrain(screenY - cardH / 2, 10, Math.max(10, p.height - cardH - 34));

        tooltipEl.style.transform = `translate(${Math.round(posX)}px, ${Math.round(posY)}px)`;
        tooltipEl.style.setProperty(
          '--tooltip-accent',
          `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.8)`
        );
      };

      const drawHUD = () => {
        p.noStroke();
        p.textSize(11);
        p.textStyle(p.NORMAL);

        let cursorX = 20;
        const y = p.height - 18;

        for (const item of LEGEND_REGIONS) {
          p.fill(item.rgb[0], item.rgb[1], item.rgb[2]);
          p.circle(cursorX, y - 3, 7);

          p.fill(156, 163, 175);
          p.text(item.name, cursorX + 10, y);
          cursorX += p.textWidth(item.name) + 28;
        }

        const zoomHint =
          zoom > 1
            ? `Zoom ${zoom.toFixed(1)}x · Clic en un nodo: explorar · Doble clic: centrar`
            : 'Clic en un nodo: explorar · Rueda: zoom · Arrastrar: mover';
        p.fill(120, 128, 140);
        p.textAlign(p.RIGHT, p.BASELINE);
        p.text(zoomHint, p.width - 20, y);
        p.textAlign(p.LEFT, p.BASELINE);
      };

      const findHoveredCluster = (
        clusters: ReadonlyArray<OriginCluster>,
        worldX: number,
        worldY: number
      ): OriginCluster | null => {
        const sizeScale = Math.pow(zoom, 0.65);
        for (let i = clusters.length - 1; i >= 0; i--) {
          const cluster = clusters[i];
          const hitRadius = Math.max(getClusterRadius(cluster.count, zoom) * 1.9, 9 / sizeScale);
          if (p.dist(worldX, worldY, cluster.x, cluster.y) <= hitRadius) {
            return cluster;
          }
        }
        return null;
      };

      const syncCanvasSize = () => {
        if (!isCanvasReady || !container || isDisposed) return;
        const { width, height } = getTargetCanvasSize();
        if (width === p.width && height === p.height) return;
        p.resizeCanvas(width, height);
        climateNoiseCache = null;
        lastBufferKey = '';
        clampOffsets();
      };
      syncSizeRef.current = syncCanvasSize;

      p.setup = () => {
        if (isDisposed) {
          p.remove();
          return;
        }

        container.replaceChildren();
        const { width, height } = getTargetCanvasSize();
        p.createCanvas(width, height);
        p.textFont('sans-serif');
        isCanvasReady = true;
      };

      p.draw = () => {
        if (isDisposed) return;

        p.background(13, 15, 18);

        const worldMouseX = (p.mouseX - offsetX) / zoom;
        const worldMouseY = (p.mouseY - offsetY) / zoom;
        const clusters = clusterOriginsByZoom(originsRef.current, p.width, p.height, zoom);
        latestClusters = clusters;

        const hovered = isMouseInside()
          ? findHoveredCluster(clusters, worldMouseX, worldMouseY)
          : null;

        p.push();
        p.translate(offsetX, offsetY);
        p.scale(zoom);

        drawGrid();
        drawContinents();

        // 1. Líneas de constelación por región
        p.strokeWeight(0.9 / zoom);
        for (let i = 0; i < clusters.length; i++) {
          const current = clusters[i];
          const rgb = REGIONS[current.region].rgb;
          const nearest = clusters
            .filter((other, idx) => idx !== i && other.region === current.region)
            .map((other) => ({
              other,
              dist: p.dist(current.x, current.y, other.x, other.y),
            }))
            .filter((item) => item.dist < 140)
            .sort((a, b) => a.dist - b.dist)
            .slice(0, 2);

          p.stroke(rgb[0], rgb[1], rgb[2], climateModeRef.current ? 95 : 42);
          for (const { other } of nearest) {
            p.line(current.x, current.y, other.x, other.y);
          }
        }

        // 2. Nodos agrupados por origen
        for (const cluster of clusters) {
          const isHovered = hovered?.id === cluster.id;
          const isSelected = selectedIdRef.current === cluster.id;
          const active = isHovered || isSelected;
          const [r, g, b] = REGIONS[cluster.region].rgb;
          const core = getClusterRadius(cluster.count, zoom);

          p.noStroke();
          p.fill(r, g, b, active ? 105 : 42);
          p.circle(cluster.x, cluster.y, core * (active ? 3.5 : 2.6));

          p.fill(r, g, b, active ? 195 : 105);
          p.circle(cluster.x, cluster.y, core * (active ? 2.2 : 1.65));

          if (isSelected) {
            p.noFill();
            p.stroke(255, 255, 255, 230);
            p.strokeWeight(1.5 / zoom);
            p.circle(cluster.x, cluster.y, core * 2.55);
          }

          // Contorno oscuro para separar el nodo de los biomas del fondo climático
          p.stroke(13, 15, 18, climateModeRef.current ? 230 : 160);
          p.strokeWeight(1.35 / zoom);
          p.fill(active ? 255 : r, active ? 255 : g, active ? 255 : b);
          p.circle(cluster.x, cluster.y, core * (active ? 1.2 : 1.08));
        }

        p.pop();

        drawHUD();

        if (hovered) {
          p.cursor('pointer');
          const screenX = hovered.x * zoom + offsetX;
          const screenY = hovered.y * zoom + offsetY;
          updateTooltipPosition(screenX, screenY, REGIONS[hovered.region].rgb);

          const hoverKey = `${hovered.id}:${hovered.count}:${hovered.originCount}`;
          if (currentHoveredKey !== hoverKey) {
            currentHoveredKey = hoverKey;
            setHoveredCluster(hovered);
          }
        } else {
          p.cursor(zoom > 1 ? 'grab' : 'default');
          if (currentHoveredKey !== null) {
            currentHoveredKey = null;
            setHoveredCluster(null);
          }
        }
      };

      p.mousePressed = () => {
        if (!isMouseInside()) {
          pressPos = null;
          return;
        }
        pressPos = { x: p.mouseX, y: p.mouseY };
      };

      p.mouseReleased = () => {
        if (!pressPos || !isMouseInside()) {
          pressPos = null;
          return;
        }
        const moved = p.dist(pressPos.x, pressPos.y, p.mouseX, p.mouseY);
        pressPos = null;
        if (moved >= 5) return;

        const worldX = (p.mouseX - offsetX) / zoom;
        const worldY = (p.mouseY - offsetY) / zoom;
        const clicked = findHoveredCluster(latestClusters, worldX, worldY);
        if (clicked) {
          onSelectRef.current(clicked);
        }
      };

      p.mouseWheel = (event?: object) => {
        if (!isMouseInside()) return;

        const wheelEvent = event as WheelEvent | undefined;
        const delta = wheelEvent?.deltaY ?? 0;
        const factor = delta < 0 ? 1.18 : 0.85;
        const nextZoom = p.constrain(zoom * factor, 1, 8);

        if (nextZoom !== zoom) {
          const ratio = nextZoom / zoom;
          offsetX = p.mouseX - (p.mouseX - offsetX) * ratio;
          offsetY = p.mouseY - (p.mouseY - offsetY) * ratio;
          zoom = nextZoom;
          clampOffsets();
        }

        return false;
      };

      p.mouseDragged = () => {
        if (!isMouseInside() || zoom <= 1) return;
        offsetX += p.mouseX - p.pmouseX;
        offsetY += p.mouseY - p.pmouseY;
        clampOffsets();
      };

      p.doubleClicked = () => {
        if (!isMouseInside()) return;
        zoom = 1;
        offsetX = 0;
        offsetY = 0;
      };

      p.windowResized = () => {
        syncCanvasSize();
      };
    };

    const p5Instance = new p5(sketch, container);
    const resizeObserver = new ResizeObserver(() => {
      syncSizeRef.current?.();
    });
    resizeObserver.observe(container);

    const handleWindowResize = () => {
      syncSizeRef.current?.();
    };
    window.addEventListener('resize', handleWindowResize);

    return () => {
      isDisposed = true;
      syncSizeRef.current = null;
      resizeObserver.disconnect();
      window.removeEventListener('resize', handleWindowResize);
      p5Instance.remove();
      container.replaceChildren();
    };
  }, []);

  const climateStats = getClimateStats(activeYear);

  return (
    <div className="world-map">
      {climateMode && (
        <ClimateYearSlider
          min={minYear}
          max={maxYear}
          value={activeYear}
          onChange={setClimateYear}
          disabled={isSingleYear}
          stats={climateStats}
        />
      )}

      <div className="world-map__stage">
        <div className="world-map__overlay-bar">
          {climateMode && (
            <ul
              className="world-map__climate-legend"
              aria-label="Leyenda de colores de la capa climática"
            >
              {CLIMATE_BIOME_LEGEND.map((item) => (
                <li key={item.id} className="world-map__climate-legend-item">
                  <span
                    className="world-map__climate-legend-swatch"
                    style={{ backgroundColor: `rgb(${item.rgb[0]}, ${item.rgb[1]}, ${item.rgb[2]})` }}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </li>
              ))}
            </ul>
          )}

          <button
            type="button"
            className={`world-map__mode-toggle ${
              climateMode ? 'world-map__mode-toggle--active' : ''
            }`}
            onClick={() => setClimateMode((prev) => !prev)}
          >
            {climateMode ? 'Vista climática: ON' : 'Vista climática: OFF'}
          </button>
        </div>

        <div
          ref={containerRef}
          className={`world-map__canvas ${loading ? 'world-map__canvas--loading' : ''}`}
        />

        <aside
          ref={tooltipRef}
          className={`world-map__tooltip ${hoveredCluster ? 'world-map__tooltip--visible' : ''}`}
          aria-live="polite"
        >
          {hoveredCluster && (
            <div className="world-map__tooltip-body">
              <span className="world-map__tooltip-region">
                {REGIONS[hoveredCluster.region].name}
              </span>
              <h3 className="world-map__tooltip-title">{hoveredCluster.label}</h3>
              <p className="world-map__tooltip-count">
                {hoveredCluster.count.toLocaleString('es-ES')}{' '}
                {hoveredCluster.count === 1 ? 'obra' : 'obras'}
              </p>
              <p className="world-map__tooltip-hint">
                Haz clic para explorar
                {hoveredCluster.originCount > 1 ? ' · Zoom para separar' : ''}
              </p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
