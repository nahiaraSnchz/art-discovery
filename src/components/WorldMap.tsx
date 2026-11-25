/**
 * @file WorldMap.tsx
 * @description Mapa mundi tipo constelación que representa los orígenes reales del
 * catálogo mediante agrupación adaptativa al zoom.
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
import './WorldMap.css';

interface WorldMapProps {
  origins: ReadonlyArray<AggregatedOrigin>;
  selectedOriginId: string | null;
  onSelectCluster: (cluster: OriginCluster) => void;
  loading?: boolean;
}

export function WorldMap({
  origins,
  selectedOriginId,
  onSelectCluster,
  loading = false,
}: WorldMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const originsRef = useRef<ReadonlyArray<AggregatedOrigin>>(origins);
  const selectedIdRef = useRef<string | null>(selectedOriginId);
  const onSelectRef = useRef(onSelectCluster);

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

      const drawContinents = () => {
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
        // Comprobamos primero los más pequeños/encima para facilitar su selección al hacer zoom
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

          p.stroke(rgb[0], rgb[1], rgb[2], 36);
          for (const { other } of nearest) {
            p.line(current.x, current.y, other.x, other.y);
          }
        }

        // 2. Nodos agrupados por origen (tamaño proporcional al total de obras)
        for (const cluster of clusters) {
          const isHovered = hovered?.id === cluster.id;
          const isSelected = selectedIdRef.current === cluster.id;
          const active = isHovered || isSelected;
          const [r, g, b] = REGIONS[cluster.region].rgb;
          const core = getClusterRadius(cluster.count, zoom);

          p.noStroke();
          p.fill(r, g, b, active ? 75 : 24);
          p.circle(cluster.x, cluster.y, core * (active ? 3.4 : 2.5));

          p.fill(r, g, b, active ? 160 : 68);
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

  return (
    <div className="world-map">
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
