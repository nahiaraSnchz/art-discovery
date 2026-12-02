# Art Discovery

[![Quality gate status](https://sonarcloud.io/api/project_badges/measure?project=nahiaraSnchz_art-discovery&metric=alert_status)](https://sonarcloud.io/summary/new_code?id=nahiaraSnchz_art-discovery)
[![Security Rating](https://sonarcloud.io/api/project_badges/measure?project=nahiaraSnchz_art-discovery&metric=security_rating)](https://sonarcloud.io/summary/new_code?id=nahiaraSnchz_art-discovery)
[![Maintainability Rating](https://sonarcloud.io/api/project_badges/measure?project=nahiaraSnchz_art-discovery&metric=sqale_rating)](https://sonarcloud.io/summary/new_code?id=nahiaraSnchz_art-discovery)
[![Duplicated Lines (%)](https://sonarcloud.io/api/project_badges/measure?project=nahiaraSnchz_art-discovery&metric=duplicated_lines_density)](https://sonarcloud.io/summary/new_code?id=nahiaraSnchz_art-discovery)
[![Coverage](https://sonarcloud.io/api/project_badges/measure?project=nahiaraSnchz_art-discovery&metric=coverage)](https://sonarcloud.io/summary/new_code?id=nahiaraSnchz_art-discovery)

> Herramienta interactiva para adivinar obras, periodos temporales y corrientes artísticas mediante el análisis cromático y la evolución temporal de sus paletas.

---

## 🎨 Características

- **Análisis cromático:** Extracción de colores dominantes a partir de colecciones pictóricas.
- **Líneas temporales de color:** Visualización de la evolución en el uso de pigmentos a lo largo de la historia del arte.
- **Mecánica interactiva:** Modo juego donde el usuario debe deducir el autor o periodo basándose en franjas cromáticas.

## 🛠️ Stack Tecnológico

- **Framework:** React 19
- **Lenguaje:** TypeScript (modo estricto)
- **Empaquetador y entorno local:** Vite
- **Estilos:** CSS3 modular con metodología BEM y variables de diseño
- **Calidad de código:** ESLint (Flat Config) + TypeScript ESLint
- **Documentación técnica:** VitePress

## 🚀 Puesta en marcha en local

### 1. Requisitos previos

- **Node.js** v20 o superior
- **npm** v10 o superior

### 2. Instalación de dependencias

Clona el repositorio, sitúate en tu rama de trabajo e instala las dependencias sincronizadas:

```bash
git clone <url-del-repositorio>
cd art-discovery
git checkout <tu-rama>
npm install
```

### 3. Comandos disponibles

| Comando              | Acción                                                      |
| :------------------- | :---------------------------------------------------------- |
| `npm run dev`        | Inicia el servidor de desarrollo en `http://localhost:5173` |
| `npm run build`      | Compila y optimiza la aplicación para producción en `dist/` |
| `npm run lint`       | Ejecuta el análisis estático de código con ESLint           |
| `npm run preview`    | Previsualiza el build de producción en local                |
| `npm run docs:dev`   | Inicia el servidor local de documentación VitePress         |
| `npm run docs:build` | Genera la web estática de la documentación                  |

---

## Mapa Mundi Interactivo (Constelación de Obras)

Visualización cartográfica desarrollada con **p5.js** (modo instancia) y **React + TypeScript** que representa obras artísticas como nodos luminosos agrupados en constelaciones regionales sobre una proyección equirectangular.

### Características implementadas

- **Constelaciones por región:** Clasificación cromática automática según coordenadas geográficas (Europa, América, Asia, África y Oceanía) conectando cada nodo con sus vecinos cercanos.
- **Navegación fluida:** Soporte para zoom centrado en el cursor mediante la rueda del ratón (`1x` a `8x`), desplazamiento (_pan_) al arrastrar y restablecimiento de vista con doble clic.
- **Vista previa enriquecida:** Tarjeta flotante HTML/CSS superpuesta al lienzo que muestra la miniatura de la obra (320 px desde Wikimedia Commons), título, autoría, ubicación y año.
- **Continentes aislados y sincronizados:** una barra de chips (`RegionFilterBar`) activa/desactiva cada continente; la silueta SVG, la capa climática y los nodos/constelaciones de ese continente desaparecen a la vez, los conteos se recalculan y el panel de obras se cierra si pertenecía al continente oculto.
- **Capa de datos local:** Normalización de coordenadas WKT (`Point(lng lat)`) y distribución en espiral para evitar solapamientos en una misma ciudad a partir de `src/data/staticArtworks.json`.

### Estructura relevante

- `src/components/WorldMap.tsx`: Composición del mapa (modo/año climático, tooltip) sobre el sketch de `p5.js`.
- `src/components/worldMap/`: Sketch de p5 (`createWorldMapSketch`) y capas de dibujo (`drawGeography`, `drawConstellation`).
- `src/components/RegionFilterBar.tsx`, `MapTooltip.tsx`, `ClimateBiomeLegend.tsx`: Componentes presentacionales puros.
- `src/data/continentRegistry.ts` + `src/data/continents/*.ts`: Registro tipado de continentes (`ContinentDefinition`) con un path SVG aislado por `RegionId` y viewBox común `0 0 360 150` (`x = lng + 180`, `y = 85 - lat`). Los paths se generan con `scripts/generate-continents.mjs` a partir de Natural Earth 1:50m (Europa/Asia separadas por Urales, Cáucaso y Bósforo/Mármara; Sinaí en Asia).
- `src/utils/mapProjection.ts`: Proyección equirectangular única (lat/lng ↔ viewBox ↔ lienzo) compartida por siluetas, clima y nodos.
- `src/utils/continentGeometry.ts`: `Path2D` por continente y máscara de continentes activos.
- `src/utils/climateLayer.ts`: Motor climático (ruido + ráster cacheados, recorte por máscara activa).
- `src/utils/constellation.ts`, `originClusters.ts`, `mapCamera.ts`: líneas de constelación, hit-testing, clústeres y cámara, todo puro.
- `src/utils/regionFilter.ts` + `src/hooks/useActiveRegions.ts`: selectores puros y estado único de continentes activos (controlado desde `MapView`).
- `src/data/mapArtworks.ts`: Parser de coordenadas WKT, filtrado de duplicados y generación de URLs de miniaturas.
- `src/data/staticArtworks.json`: Conjunto de datos estático extraído de Wikidata Query Service.

### Hoja de ruta

- [x] **Fase 1:** Mapa mundi estático con constelaciones regionales, zoom/desplazamiento y vista previa con imagen.
- [ ] **Fase 2:** Línea temporal interactiva con filtro por años y transición progresiva de monocromo a color.
- [ ] **Fase 3:** Ficha detallada de obra al seleccionar un nodo y sincronización con el catálogo.

## 🏛️ Decisiones Técnicas y Arquitectura

### 1. Proxy Inverso para la API (Bypass de CORS y 403)

La API de Chicago bloquea las llamadas directas desde `localhost` vía Cloudflare. Vite actúa como proxy local interceptando la ruta `/api-artic` para:

- Redirigir hacia `https://api.artic.edu`.
- Limpiar cabeceras `origin` y `referer`.
- Inyectar la cabecera `AIC-User-Agent` requerida por los términos de uso del museo.

### 2. Pipeline de Imágenes IIIF y Bypass de CORP

El CDN de imágenes del museo devuelve `Cross-Origin-Resource-Policy: same-origin`, impidiendo que el navegador pinte las imágenes en un dominio externo.

- Las URLs de imagen se procesan a través de `https://wsrv.nl/?url=...`.
- Este proxy intermedio sirve los recursos con cabeceras CORS abiertas y compresión adaptativa sin saturar el servidor origen.

---

## 🧩 Componentes y Módulos Implementados

```text
src/
├── components/
│   ├── ArtworkCard.tsx      # Ficha atómica de obra (imagen diferida, metadata y fallback)
│   ├── ArtworkCard.css      # Estilos visuales de la tarjeta con BEM
│   ├── SearchBar.tsx        # Barra de entrada de búsqueda con botón de borrado rápido
│   └── SearchBar.css        # Estilos y estados focus/hover del buscador
├── hooks/
│   └── useDebounce.ts       # Hook reactivo para retrasar peticiones al escribir (450ms)
├── services/
│   └── artService.ts        # Adaptador HTTP (fetchCatalog, fetchCatalogYearBounds y mapper de dominio)
├── types/
│   └── artwork.ts           # Interfaces TypeScript (Artwork, ArtworkPagination)
├── App.tsx                  # Orquestador: vista principal, paginación y gestión de estados
├── App.css                  # Layout general, contenedor y cuadrícula adaptable
└── index.css                # Variables de diseño globales y reseteo base
```

---

## 🌿 Flujo de Trabajo con Git

1. **Ramas de funcionalidad:** Trabaja siempre sobre ramas temáticas (`feature/<nombre>`, `fix/<nombre>`).
2. **Commits semánticos:** Sigue el estándar de Conventional Commits (`feat:`, `fix:`, `docs:`, `refactor:`, `chore:`).
3. **Control de calidad:** Antes de subir cualquier cambio, comprueba que el linter pasa en verde:
   ```bash
   npm run lint
   ```
