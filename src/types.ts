import type { StyleSpecification } from 'maplibre-gl'
import type { ColorInput } from './color'

export type MapLibreModule = typeof import('maplibre-gl')

export interface GlobeZoomMarker {
  id: string
  lat: number
  lon: number
  /** Tooltip text and accessible name. Markers without a label are not clickable. */
  label?: string
  /** Secondary tooltip text, e.g. a status ("Jakarta · Online"). */
  sublabel?: string
  /** Marker color (`[r, g, b]` in 0..1 or a CSS hex / rgb() string). Defaults to `markerColor`. */
  color?: ColorInput
}

export interface GlobeView {
  /** Latitude at the center of the globe. */
  lat: number
  /** Longitude at the center of the globe. */
  lon: number
  /** Current cobe scale. */
  scale: number
  /** Current zoom-in speed (ln scale / second). */
  speed: number
}

export interface GlobeZoomIntro {
  /** Point the globe spins to and settles on. */
  home: { lat: number; lon: number }
  /** Final horizontal offset (px) of `home` to the right of the globe center. */
  offsetPx?: number
  /** Scale at the start of the intro (defaults to `scale`). */
  fromScale?: number
  /** Duration in ms. Default 3200. */
  duration?: number
}

export interface GlobeZoomMapOptions {
  /**
   * MapLibre style URL or object. Defaults to the free CARTO basemaps
   * (Positron / Dark Matter) built on OpenStreetMap data.
   */
  style?: string | StyleSpecification
  /**
   * CARTO basemaps API key, appended to the default CARTO style URL as `?key=`. CARTO requires
   * a key (free tiers available): https://carto.com/basemaps/apikey/
   */
  cartoKey?: string
  /** Street-level zoom the lens flies to. Default 14. */
  zoom?: number
  /**
   * Attribution HTML shown while the street map is visible. Keep the OpenStreetMap credit
   * (and your tile provider's) when you change it. `false` hides it — only do that if you
   * show the attribution elsewhere on the page.
   */
  attribution?: string | false
  /**
   * URL of `maplibre-gl/dist/maplibre-gl-worker.mjs`. Required with most bundlers, e.g. in
   * Vite: `import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'`.
   */
  workerUrl?: string
  /** Custom MapLibre loader. Default: `import('maplibre-gl')`. */
  load?: () => Promise<MapLibreModule>
  /** Delay (ms) before MapLibre is downloaded, so it does not compete with page load. Default 400. */
  delay?: number
}

export interface GlobeZoomOptions {
  markers?: GlobeZoomMarker[]
  /** Marker to rotate to the center and zoom into; `null` = free spin. */
  focusId?: string | null
  /** Render clickable markers with tooltips. Default `false`. */
  interactive?: boolean
  /** Drag to rotate (when not focused). Default `true`. */
  draggable?: boolean
  /** Dark theme. Default `true`. */
  dark?: boolean
  /** Auto-rotation speed (radians / second). Default 0.12. */
  speed?: number
  /** Point facing the camera at start. Creation only. */
  start?: { lat: number; lon: number }
  /** Initial tilt (radians); positive = north pole leans toward the camera. Default 0.18. */
  tilt?: number
  /** cobe marker size (relative to the sphere radius). Default 0.016. */
  markerSize?: number
  /** Globe scale: 1 = whole sphere fits the canvas (radius = 40 % of the side). Default 1. */
  scale?: number
  /** Globe scale when focused, right before the street map takes over. Default 8. */
  focusScale?: number
  /** Intro mode (decorative): spin + grow from `fromScale` to `scale` and settle on `home`. Creation only. */
  intro?: GlobeZoomIntro
  /** Canvas devicePixelRatio cap (cobe's shader is heavy). Default 1.5. */
  maxDpr?: number
  /** Land dot density. Clamped to `MAP_SAMPLES_MAX`. Default 16000. */
  mapSamples?: number
  /** Extra land dots `[lat, lon]` (see `landDots`). */
  land?: [number, number][]
  /** Size of the extra land dots. Default 0.01. */
  landSize?: number
  /** Cover cobe's built-in Antarctica (shows up as odd dotted lines when tilted). Default `false`. */
  hideSouthPole?: boolean
  /** Soft circular mask so the zoomed globe / map never shows square canvas edges. Default `true`. */
  mask?: boolean
  baseColor?: ColorInput
  markerColor?: ColorInput
  glowColor?: ColorInput
  landColor?: ColorInput
  /** Color of the dots that cover the south pole (should match the sphere). */
  oceanColor?: ColorInput
  diffuse?: number
  mapBrightness?: number
  /** Street-map lens (MapLibre). `false` disables it. Creation only. */
  map?: GlobeZoomMapOptions | false
  /** Accessible label of the globe group. */
  label?: string
  /** Pointer entered / left a marker (`null` = left the globe). */
  onHover?: (id: string | null) => void
  /** Marker clicked. */
  onSelect?: (id: string) => void
  /** Globe finished zooming into `focusId` (`null` when it leaves). */
  onArrive?: (id: string | null) => void
}

export interface GlobeZoom {
  /** Merge new options (markers, focus, colors, callbacks…). */
  update(options: Partial<GlobeZoomOptions>): void
  /** Current view of the globe. */
  view(): GlobeView
  /** Stop rendering and remove everything from the container. */
  destroy(): void
}
