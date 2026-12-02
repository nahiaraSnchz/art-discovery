/**
 * @file ClimateBiomeLegend.tsx
 * @description Leyenda presentacional de los colores de bioma de la capa climática.
 * @module components/ClimateBiomeLegend
 */

import { CLIMATE_BIOME_LEGEND } from '@/utils/climateModel';

export function ClimateBiomeLegend() {
  return (
    <ul className="world-map__climate-legend" aria-label="Leyenda de colores de la capa climática">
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
  );
}
