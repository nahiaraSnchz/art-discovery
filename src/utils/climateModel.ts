/**
 * @file climateModel.ts
 * @description Modelo paleoclimático e histórico con transiciones orgánicas entre -5000 y 3000.
 * @module utils/climateModel
 */

import { MAX_PLAUSIBLE_YEAR } from '@/utils/yearRange';

/** Formatea un año histórico para el visor climático ("a. C." o "d. C."). */
export function formatHistoricalYear(year: number): string {
  const rounded = Math.round(year);
  return rounded < 0 ? `${Math.abs(rounded)} a. C.` : `${rounded} d. C.`;
}

export interface ClimateStats {
  year: number;
  /** Degradación por calentamiento global (0.0 = estable, 1.0 = extremo). */
  warmingSeverity: number;
  /** Intensidad de enfriamiento boreal (0.0 = templado, 1.0 = máximo de la Pequeña Edad de Hielo). */
  coolingFactor: number;
  /** Verdor del Sáhara y cinturón norteafricano (1.0 = Sáhara Verde, 0.0 = desierto actual). */
  saharaGreenness: number;
  /** Anomalía térmica formateada respecto a la media preindustrial (1850-1900). */
  anomalyLabel: string;
  /** Etapa climática del periodo seleccionado. */
  eraLabel: string;
  /** Indica si la temperatura es cálida (para destacar el indicador). */
  isWarm: boolean;
}

export interface ClimateBiomeLegendItem {
  id: 'boreal' | 'forest' | 'transition' | 'arid' | 'degraded';
  label: string;
  rgb: [number, number, number];
}

/** Leyenda cromática oficial de biomas para la capa climática del mapa. */
export const CLIMATE_BIOME_LEGEND: ReadonlyArray<ClimateBiomeLegendItem> = [
  { id: 'boreal', label: 'Bosque boreal frío', rgb: [30, 74, 72] },
  { id: 'forest', label: 'Bosque conservado', rgb: [38, 94, 64] },
  { id: 'transition', label: 'Transición seca', rgb: [128, 114, 54] },
  { id: 'arid', label: 'Zona árida', rgb: [192, 104, 46] },
  { id: 'degraded', label: 'Estrés térmico extremo', rgb: [220, 38, 38] },
];

/**
 * Calcula los parámetros climáticos globales para cualquier año entre -5000 y 3000.
 */
export function getClimateStats(rawYear: number): ClimateStats {
  const year = Math.round(rawYear);
  const currentMaxYear = Math.max(MAX_PLAUSIBLE_YEAR, 1851);

  // 1. Óptimo del Holoceno / Sáhara Verde (-5000 a -2500)
  if (year <= -2500) {
    const progress = Math.max(0, (year + 5000) / 2500);
    return {
      year,
      warmingSeverity: 0.04,
      coolingFactor: 0.1,
      saharaGreenness: 1 - progress * 0.72,
      anomalyLabel: '+0.4 °C',
      eraLabel: 'Sáhara Verde · Holoceno',
      isWarm: false,
    };
  }

  // 2. Aridificación de la Antigüedad (-2500 a -200)
  if (year <= -200) {
    const progress = (year + 2500) / 2300;
    return {
      year,
      warmingSeverity: 0.06,
      coolingFactor: 0.05,
      saharaGreenness: Math.max(0, 0.28 * (1 - progress)),
      anomalyLabel: '0.0 °C',
      eraLabel: 'Aridificación antigua',
      isWarm: false,
    };
  }

  // 3. Óptimo Climático Romano y Medieval (-200 a 1250)
  if (year <= 1250) {
    return {
      year,
      warmingSeverity: 0.14,
      coolingFactor: 0,
      saharaGreenness: 0,
      anomalyLabel: '+0.2 °C',
      eraLabel: 'Óptimo Romano y Medieval',
      isWarm: false,
    };
  }

  // 4. Pequeña Edad de Hielo (1250 a 1850)
  if (year <= 1850) {
    const cycle = Math.sin(((year - 1250) / 600) * Math.PI);
    const anomaly = -0.15 - cycle * 0.55;
    return {
      year,
      warmingSeverity: 0.02,
      coolingFactor: cycle,
      saharaGreenness: 0,
      anomalyLabel: `${anomaly.toFixed(1)} °C`,
      eraLabel: 'Pequeña Edad de Hielo',
      isWarm: false,
    };
  }

  // 5. Calentamiento histórico (1850 hasta MAX_PLAUSIBLE_YEAR)
  if (year <= currentMaxYear) {
    const progress = (year - 1850) / (currentMaxYear - 1850);
    const curved = Math.pow(progress, 1.45);
    const anomaly = -0.1 + curved * 1.38;
    const sign = anomaly >= 0 ? '+' : '';
    return {
      year,
      warmingSeverity: 0.04 + curved * 0.22,
      coolingFactor: 0,
      saharaGreenness: 0,
      anomalyLabel: `${sign}${anomaly.toFixed(1)} °C`,
      eraLabel: 'Calentamiento histórico',
      isWarm: anomaly > 0.35,
    };
  }

  // 6. Proyección climática futura (MAX_PLAUSIBLE_YEAR a 3000)
  const futureSpan = Math.max(1, 3000 - currentMaxYear);
  const progress = Math.min(1, (year - currentMaxYear) / futureSpan);
  const anomaly = 1.28 + progress * 3.52;
  return {
    year,
    warmingSeverity: 0.26 + progress * 0.58,
    coolingFactor: 0,
    saharaGreenness: 0,
    anomalyLabel: `+${anomaly.toFixed(1)} °C`,
    eraLabel: 'Proyección climática',
    isWarm: true,
  };
}

/**
 * Devuelve el color RGB de una parcela combinando Ruido Perlin (0..1) y latitud/longitud
 * mediante gradientes continuos (sin cortes rectos ni zonas blancas).
 */
export function getBiomeRgb(
  noiseValue: number,
  lat: number,
  lng: number,
  stats: ClimateStats
): [number, number, number] {
  const absLat = Math.abs(lat);

  // 1. Gradiente suave para el cinturón Sáhara–Arabia (se mantiene en tonos áridos, no grises)
  const dLat = (lat - 23) / 11;
  const dLng = (lng - 18) / 34;
  const saharaBell = Math.exp(-(dLat * dLat + dLng * dLng));
  const desertAridity = saharaBell * (1 - stats.saharaGreenness * 0.96) * 0.48;

  // 2. Franjas subtropicales (~25° N/S) moduladas por ruido
  const bandShape = Math.exp(-Math.pow((absLat - 25) / 11, 2));
  const subtropicAridity =
    bandShape * (0.04 + noiseValue * 0.24) * (1 - stats.saharaGreenness * saharaBell * 0.9);

  // 3. Degradación extrema / urbana (independiente de los desiertos naturales)
  const degradationStress = stats.warmingSeverity * 0.9 + (0.5 - noiseValue) * 0.65;
  if (stats.warmingSeverity > 0.22 && degradationStress > 0.53) {
    return [220, 38, 38];
  }

  // 4. Índice combinado de aridez y estrés térmico
  const localStress =
    stats.warmingSeverity * 0.82 + desertAridity + subtropicAridity - (noiseValue - 0.5) * 0.85;

  // Naranja árido / terracota
  if (localStress > 0.4) {
    return [192, 104, 46];
  }

  // Ocre / oliva seco (transición)
  if (localStress > 0.26) {
    return [128, 114, 54];
  }

  // Bosques boreales fríos durante la Pequeña Edad de Hielo
  if (stats.coolingFactor > 0.2 && absLat > 42 - (noiseValue - 0.5) * 14) {
    return noiseValue > 0.52 ? [30, 74, 72] : [26, 62, 64];
  }

  // Verde bosque (ecosistema conservado)
  return noiseValue > 0.58 ? [38, 94, 64] : [30, 76, 54];
}
