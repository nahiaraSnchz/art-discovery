/**
 * @file tooltipPlacement.ts
 * @description Posicionamiento puro de la tarjeta informativa respecto al lienzo.
 * @module utils/tooltipPlacement
 */

import type { MapPoint } from '@/types/map';

export const TOOLTIP_WIDTH = 240;
const TOOLTIP_HEIGHT = 110;
const TOOLTIP_GAP = 14;
const EDGE_PADDING = 10;
/** Reserva inferior para no tapar el texto de ayuda del lienzo. */
const BOTTOM_RESERVE = 34;

/**
 * Calcula la esquina superior izquierda de la tarjeta junto al punto de pantalla indicado,
 * volteándola a la izquierda si no cabe a la derecha.
 */
export function computeTooltipPlacement(
  screenX: number,
  screenY: number,
  canvasWidth: number,
  canvasHeight: number
): MapPoint {
  const x =
    screenX + TOOLTIP_WIDTH + TOOLTIP_GAP > canvasWidth
      ? Math.max(EDGE_PADDING, screenX - TOOLTIP_WIDTH - TOOLTIP_GAP)
      : screenX + TOOLTIP_GAP;

  const maxY = Math.max(EDGE_PADDING, canvasHeight - TOOLTIP_HEIGHT - BOTTOM_RESERVE);
  const y = Math.min(maxY, Math.max(EDGE_PADDING, screenY - TOOLTIP_HEIGHT / 2));

  return { x: Math.round(x), y: Math.round(y) };
}
