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
import { getBiomeRgb, getClimateStats } from '@/utils/climateModel';
import type { YearRange } from '@/utils/yearRange';
import './WorldMap.css';

interface WorldMapProps {
  origins: ReadonlyArray<AggregatedOrigin>;
  selectedOriginId: string | null;
  onSelectCluster: (cluster: OriginCluster) => void;
  yearRange?: YearRange | null;
  loading?: boolean;
}

function formatHistoricalYear(year: number): string {
  return year < 0 ? `${Math.abs(year)} a. C.` : `${year} d. C.`;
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

  const [climateMode, setClimateMode] = useState<boolean>(true);
  const climateModeRef = useRef<boolean>(climateMode);

  // Permite probar cualquier año (-5000 a 3000) localmente y se resetea si cambia yearRange desde el padre
  const [yearOverride, setYearOverride] = useState<{
    propEnd: number | undefined;
    year: number;
  } | null>(null);

  const propYearEnd = yearRange?.end;
  const activeYear =
    yearOverride && yearOverride.propEnd === propYearEnd
      ? yearOverride.year
      : (propYearEnd ?? 2025);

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

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    container.replaceChildren();

    let isDisposed = false;
    let currentHoveredKey: string | null = null;
    let latestClusters: OriginCluster[] = [];
    let pressPos: { x: number; y: number } | null = null;

    const sketch = (p: p5) => {
      let zoom = 1;
      let offsetX = 0;
      let offsetY = 0;
      let climateBuffer: p5.Graphics | null = null;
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

      const rebuildClimateBuffer = (year: number) => {
        if (
          !climateBuffer ||
          climateBuffer.width !== p.width ||
          climateBuffer.height !== p.height
        ) {
          climateBuffer?.remove();
          climateBuffer = p.createGraphics(p.width, p.height);
          climateBuffer.pixelDensity(1);
        }

        climateBuffer.clear();
        const gCtx = climateBuffer.drawingContext as CanvasRenderingContext2D;
        const stats = getClimateStats(year);

        // Referencias de proyección para convertir píxeles (x, y) a coordenadas reales (lat, lng)
        const topLeft = projectLatLng(85, -180, p.width, p.height);
        const bottomRight = projectLatLng(-65, 180, p.width, p.height);

        gCtx.save();
        gCtx.beginPath();
        for (const continent of CONTINENTS) {
          continent.forEach(([lng, lat], idx) => {
            const point = projectLatLng(lat, lng, p.width, p.height);
            if (idx === 0) {
              gCtx.moveTo(point.x, point.y);
            } else {
              gCtx.lineTo(point.x, point.y);
            }
          });
          gCtx.closePath();
        }
        gCtx.clip();

        const cellSize = 7;
        gCtx.strokeStyle = 'rgba(13, 15, 18, 0.28)';
        gCtx.lineWidth = 0.6;

        for (let x = 0; x < p.width; x += cellSize) {
          const centerX = x + cellSize * 0.5;
          const lng = p.map(centerX, topLeft.x, bottomRight.x, -180, 180);

          for (let y = 0; y < p.height; y += cellSize) {
            const centerY = y + cellSize * 0.5;
            const lat = p.map(centerY, topLeft.y, bottomRight.y, 85, -65);

            const nMacro = p.noise((lng + 180) * 0.032, (85 - lat) * 0.042);
            const nDetail = p.noise((lng + 180) * 0.11 + 40, (85 - lat) * 0.12 + 40);
            const rawNoise = nMacro * 0.72 + nDetail * 0.28;
            const n = Math.min(1, Math.max(0, (rawNoise - 0.28) / 0.44));

            const [r, g, b] = getBiomeRgb(n, lat, lng, stats);

            gCtx.fillStyle = `rgb(${r}, ${g}, ${b})`;
            gCtx.fillRect(x, y, cellSize, cellSize);
            gCtx.strokeRect(x, y, cellSize, cellSize);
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

      p.setup = () => {
        if (isDisposed) {
          p.remove();
          return;
        }

        container.replaceChildren();
        const width = container.clientWidth;
        const height = Math.round(width * 0.48);
        p.createCanvas(width, height);
        p.textFont('sans-serif');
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

          p.stroke(rgb[0], rgb[1], rgb[2], climateModeRef.current ? 55 : 36);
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
          p.fill(r, g, b, active ? 85 : 32);
          p.circle(cluster.x, cluster.y, core * (active ? 3.4 : 2.5));

          p.fill(r, g, b, active ? 175 : 85);
          p.circle(cluster.x, cluster.y, core * (active ? 2.1 : 1.55));

          if (isSelected) {
            p.noFill();
            p.stroke(255, 255, 255, 210);
            p.strokeWeight(1.4 / zoom);
            p.circle(cluster.x, cluster.y, core * 2.5);
            p.noStroke();
          }

          p.fill(active ? 255 : r, active ? 255 : g, active ? 255 : b);
          p.circle(cluster.x, cluster.y, core * (active ? 1.15 : 1));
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
        if (!container || isDisposed) return;
        const width = container.clientWidth;
        const height = Math.round(width * 0.48);
        p.resizeCanvas(width, height);
        lastBufferKey = '';
        clampOffsets();
      };
    };

    const p5Instance = new p5(sketch, container);

    return () => {
      isDisposed = true;
      p5Instance.remove();
      container.replaceChildren();
    };
  }, []);

  const climate = getClimateStats(activeYear);

  return (
    <div className="world-map">
      <div className="world-map__overlay-bar">
        {climateMode && (
          <div className="world-map__climate-badge" aria-live="polite">
            <span className="world-map__climate-era">
              {climate.eraLabel} · {formatHistoricalYear(climate.year)}
            </span>
            <input
              type="range"
              min={-5000}
              max={3000}
              step={25}
              value={activeYear}
              onChange={(e) =>
                setYearOverride({ propEnd: propYearEnd, year: Number(e.target.value) })
              }
              className="world-map__climate-slider"
              aria-label="Explorar evolución climática por año"
            />
            <span
              className={`world-map__climate-temp ${
                climate.isWarm ? 'world-map__climate-temp--warm' : ''
              }`}
            >
              {climate.anomalyLabel}
            </span>
          </div>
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
            <span className="world-map__tooltip-region">{REGIONS[hoveredCluster.region].name}</span>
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
  );
}
