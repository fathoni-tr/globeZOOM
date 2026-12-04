// Street-map lens on top of the globe, one continuous zoom with no pause:
// in  — the globe zooms toward the marker; when it is almost done (`arrivedId`) the map
//       appears at the globe's current view and keeps zooming at the same initial speed;
// out — the map hands off at once (`hold(null)`): it dissolves while zooming out a little,
//       and the globe, centered on the marker underneath, zooms out from there.
import type { GeoJSONSource, Map as MapLibreMap, StyleSpecification } from 'maplibre-gl'
import { toCss, type RGB } from './color'
import { FOCUS_ZOOM_RATE, mapZoomForScale } from './geo'
import type { GlobeView, GlobeZoomMapOptions, MapLibreModule } from './types'

export const CARTO_STYLE = {
  light: 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json',
  dark: 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json',
}

export const DEFAULT_ATTRIBUTION =
  '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors' +
  ' · © <a href="https://carto.com/attributions" target="_blank" rel="noopener">CARTO</a>'

const IN_MS = 2200
/** Zoom-out: the street map dissolves into the globe over this time… */
const OUT_FADE_MS = 400
/** …while zooming out this many levels (stays within the tiles it has loaded). */
const OUT_DROP = 1
/** Map-to-map flight between two markers (zoom out, pan, zoom back in). */
const FLY_MS = 3000
/**
 * How far the flight zooms out (MapLibre `curve`, default 1.42). Higher = further out, so the
 * pan between the two markers covers fewer pixels and reads slower.
 */
const FLY_CURVE = 1.9
/** Share of the flight spent accelerating (start) and decelerating (end). */
const FLY_RAMP_IN = 0.3
const FLY_RAMP_OUT = 0.4

/**
 * Ease in-out with a flat middle: smooth (cosine) acceleration, a constant cruise speed, then
 * a long smooth deceleration. The cruise — where the pan happens — peaks at only ~1.5× the
 * average speed (a cubic ease-in-out peaks at 3×), and the slow tail leaves time for the
 * destination tiles to load and render before the zoom settles.
 */
function easeFlight(x: number): number {
  const a = FLY_RAMP_IN
  const b = FLY_RAMP_OUT
  const v = 1 / (1 - (a + b) / 2)
  if (x <= 0) return 0
  if (x >= 1) return 1
  if (x < a) return v * (x / 2 - (a / (2 * Math.PI)) * Math.sin((Math.PI * x) / a))
  if (x <= 1 - b) return v * (a / 2 + (x - a))
  const r = 1 - x
  return 1 - v * (r / 2 - (b / (2 * Math.PI)) * Math.sin((Math.PI * r) / b))
}

export interface LensMarker {
  id: string
  lat: number
  lon: number
  label?: string
  sublabel?: string
  color: RGB
}

export interface LensContext {
  dark: boolean
  markers(): LensMarker[]
  /** Desired marker (hover / selected). */
  focusId(): string | null
  /** Marker the globe has fully zoomed into. */
  arrivedId(): string | null
  view(): GlobeView
  size(): number
  focusScale(): number
  baseScale(): number
  strokeColor(): string
  /** Marker currently shown by the lens: the globe must stay centered on it. */
  hold(id: string | null): void
}

export interface Lens {
  /** Focus / arrival changed. */
  sync(): void
  /** Marker data changed. */
  refresh(): void
  /** Container may have become visible. */
  resize(): void
  destroy(): void
}

type GeoJSONSourceData = Parameters<GeoJSONSource['setData']>[0]

export function createLens(root: HTMLElement, options: GlobeZoomMapOptions, ctx: LensContext): Lens {
  const NEAR = options.zoom ?? 14
  const el = document.createElement('div')
  el.className = 'gz-lens'
  el.setAttribute('aria-hidden', 'true')
  const container = document.createElement('div')
  container.className = 'gz-lens-map'
  const tip = document.createElement('p')
  tip.className = 'gz-tip'
  tip.hidden = true
  el.append(container, tip)
  if (options.attribution !== false) {
    const attrib = document.createElement('p')
    attrib.className = 'gz-attrib'
    attrib.innerHTML = options.attribution ?? DEFAULT_ATTRIBUTION
    el.append(attrib)
  }
  root.append(el)

  let map: MapLibreMap | null = null
  let ready = false
  let shown = false
  let arrived = false
  let currentId: string | null = null
  let leaving = false
  let prefetchedId: string | null = null
  let timer = 0
  let started = false
  let disposed = false

  const find = (id: string | null) => (id ? ctx.markers().find((m) => m.id === id) : undefined)

  function render() {
    el.classList.toggle('gz-shown', shown)
    const current = find(currentId)
    if (current && arrived && current.label) {
      tip.hidden = false
      tip.textContent = current.label
      if (current.sublabel) {
        const sub = document.createElement('span')
        sub.className = 'gz-sub'
        sub.textContent = ` · ${current.sublabel}`
        tip.append(sub)
      }
    } else {
      tip.hidden = true
    }
  }

  const globeZoom = (lat: number, scale = ctx.focusScale()) =>
    mapZoomForScale(lat, scale, container.clientWidth || ctx.size() || 800)

  function geojson(): GeoJSONSourceData {
    return {
      type: 'FeatureCollection',
      features: ctx.markers().map((m) => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [m.lon, m.lat] },
        properties: { color: toCss(m.color), focus: m.id === currentId ? 1 : 0 },
      })),
    }
  }

  function refresh() {
    if (ready) (map?.getSource('markers') as GeoJSONSource | undefined)?.setData(geojson())
    render()
  }

  function addLayers(m: MapLibreMap) {
    if (m.getSource('markers')) return
    m.addSource('markers', { type: 'geojson', data: geojson() })
    m.addLayer({
      id: 'markers',
      type: 'circle',
      source: 'markers',
      paint: {
        'circle-color': ['get', 'color'],
        'circle-radius': ['case', ['==', ['get', 'focus'], 1], 9, 6],
        'circle-stroke-color': ctx.strokeColor(),
        'circle-stroke-width': 2,
      },
    })
  }

  function setCurrent(id: string | null) {
    currentId = id
    refresh()
  }

  function flyIn(id: string) {
    const t = find(id)
    if (!map || !t) return
    setCurrent(id)
    ctx.hold(id)
    arrived = false
    render()
    map.flyTo({
      center: [t.lon, t.lat],
      zoom: NEAR,
      duration: FLY_MS,
      curve: FLY_CURVE,
      easing: easeFlight,
      essential: true,
    })
  }

  function enter(id: string) {
    const t = find(id)
    const v = ctx.view()
    if (!map || !t) return
    leaving = false
    clearTimeout(timer)
    el.style.transitionDuration = ''
    // Appear exactly at the globe's current view (center & scale) and keep zooming.
    const z0 = globeZoom(v.lat, v.scale)
    map.jumpTo({ center: [v.lon, v.lat], zoom: z0 })
    setCurrent(id)
    ctx.hold(id)
    shown = true
    arrived = false
    render()
    // Hermite: start with slope = globe speed, stop smoothly at NEAR.
    const s0 = Math.min(2.5, ((v.speed / Math.LN2) * IN_MS) / 1000 / (NEAR - z0))
    map.easeTo({
      center: [t.lon, t.lat],
      zoom: NEAR,
      duration: IN_MS,
      easing: (x) => s0 * x + (3 - 2 * s0) * x * x + (s0 - 2) * x ** 3,
      essential: true,
    })
  }

  function leave() {
    const t = find(currentId)
    if (!map || !t || leaving) return
    leaving = true
    arrived = false
    clearTimeout(timer)
    map.stop()
    // Hand off right away instead of zooming the street map all the way out: MapLibre only
    // holds tiles for the levels it actually rendered, so zooming out from street level shows
    // the empty (black) background until each coarser level loads. The globe, still centered
    // on the marker, starts zooming out underneath while the map dissolves, zooming out only
    // as far as its loaded tiles reach.
    shown = false
    el.style.transitionDuration = `${OUT_FADE_MS}ms`
    render()
    ctx.hold(null)
    const k = (FOCUS_ZOOM_RATE * OUT_FADE_MS) / 1000
    map.easeTo({
      center: [t.lon, t.lat],
      zoom: map.getZoom() - OUT_DROP,
      duration: OUT_FADE_MS,
      // Same shape as the globe's zoom-out (fast start, easing off).
      easing: (x) => (1 - Math.exp(-k * x)) / (1 - Math.exp(-k)),
      essential: true,
    })
    timer = window.setTimeout(() => {
      leaving = false
      setCurrent(null)
    }, OUT_FADE_MS)
  }

  function sync() {
    if (!ready || !map) return
    const want = ctx.focusId()
    const globeAt = ctx.arrivedId()
    if (want && (shown || leaving)) {
      // Already visible, or still fading out (moving between two list rows passes through
      // "no focus" for an instant): bring the map back and fly to the new marker — zooming
      // out and in again — without going through the globe.
      if (want !== currentId || leaving) {
        leaving = false
        clearTimeout(timer)
        shown = true
        el.style.transitionDuration = ''
        flyIn(want)
      }
    } else if (want && globeAt === want) {
      enter(want)
    } else if (want && want !== prefetchedId) {
      // While the globe is still zooming: point the hidden map at the marker to preload tiles.
      const t = find(want)
      if (t) map.jumpTo({ center: [t.lon, t.lat], zoom: globeZoom(t.lat) })
      prefetchedId = want
    }
    if (!want) {
      prefetchedId = null
      if (shown) leave()
    }
  }

  async function start() {
    if (started || disposed || container.clientWidth === 0) return
    started = true
    try {
      const lib: MapLibreModule = await (options.load ?? (() => import('maplibre-gl')))()
      if (disposed) return
      if (options.workerUrl) lib.setWorkerUrl(options.workerUrl)
      const carto = ctx.dark ? CARTO_STYLE.dark : CARTO_STYLE.light
      const style: string | StyleSpecification =
        options.style ??
        (options.cartoKey ? `${carto}?key=${encodeURIComponent(options.cartoKey)}` : carto)
      const m = new lib.Map({
        container,
        style,
        center: [0, 0],
        zoom: 2,
        interactive: false,
        attributionControl: false,
        renderWorldCopies: false,
        // Keep loading the coarser tiles passed while zooming in: they fill the view as
        // fallbacks instead of leaving blank patches until the final zoom level arrives.
        cancelPendingTileRequestsWhileZooming: false,
      })
      map = m
      m.on('style.load', () => addLayers(m))
      m.on('moveend', () => {
        arrived = shown && !leaving && currentId !== null
        render()
      })
      m.once('load', () => {
        ready = true
        refresh()
        sync()
      })
    } catch {
      // Offline / blocked: no lens, the globe keeps working.
      started = false
    }
  }

  // Loaded once the page settles so the first hover does not wait for the download.
  let due = false
  const delayTimer = window.setTimeout(() => {
    due = true
    void start()
  }, options.delay ?? 400)

  return {
    sync,
    refresh,
    resize() {
      // Hidden at first (e.g. `display: none` on small screens): load once it shows up.
      if (due && !started) void start()
    },
    destroy() {
      disposed = true
      clearTimeout(delayTimer)
      clearTimeout(timer)
      map?.remove()
      map = null
      el.remove()
    },
  }
}
