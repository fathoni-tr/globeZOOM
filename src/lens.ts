// Street-map lens on top of the globe, one continuous zoom with no pause:
// in  — the globe zooms toward the marker; when it is almost done (`arrivedId`) the map
//       appears at the globe's current view and keeps zooming at the same initial speed;
// out — the map zooms out to the globe's scale and arrives at the same speed the globe
//       starts zooming out with, then hands off (`hold(null)`) while fading. The tiles for
//       that zoom-out are prefetched while the map rests on the marker, so it never shows
//       the empty (black) background on the way out.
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

const FADE_MS = 250
const IN_MS = 2200
/** Street-map zoom-out down to the globe's scale before the globe takes over. */
const OUT_MS = 1300
/** Speed of the zoom-out (share of normal) while the tiles of the current level load… */
const OUT_WAIT_RATE = 0.08
/** …but never waiting longer than this in total (offline, slow network). */
const OUT_MAX_MS = 3000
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
    cancelOut()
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
    cancelOut()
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

  /** Globe zoom speed (map zoom levels / second) at a remaining distance of `lnGap`. */
  const globeSpeed = (lnGap: number) => (FOCUS_ZOOM_RATE * lnGap) / Math.LN2

  function leave() {
    const t = find(currentId)
    if (!map || !t || leaving) return
    leaving = true
    arrived = false
    render()
    clearTimeout(timer)
    map.stop()
    cancelOut()
    const ratio = Math.log(ctx.focusScale() / ctx.baseScale())
    // Reach the globe's scale with the globe's initial zoom-out speed, then hand off.
    const z0 = map.getZoom()
    const c0 = map.getCenter()
    const z1 = globeZoom(t.lat)
    const dz = Math.max(0.5, z0 - z1)
    const s1 = Math.min(2.5, (globeSpeed(ratio) * OUT_MS) / 1000 / dz)
    const ease = (x: number) => (3 - s1) * x * x + (s1 - 2) * x ** 3
    // Driven frame by frame instead of `easeTo` so it can wait for tiles: while the level the
    // view has just reached is still loading, the zoom-out slows to a crawl (smoothly), then
    // picks up again — so the street map never shows empty (black) areas on the way out.
    const begin = performance.now()
    let last = begin
    let progress = 0
    let rate = 1
    const step = (now: number) => {
      if (!map || !leaving) return
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const ready = tilesLoaded() || now - begin > OUT_MAX_MS
      rate += ((ready ? 1 : OUT_WAIT_RATE) - rate) * (1 - Math.exp(-dt * 12))
      progress = Math.min(1, progress + (dt * 1000 * rate) / OUT_MS)
      const k = ease(progress)
      map.jumpTo({
        center: [c0.lng + (t.lon - c0.lng) * k, c0.lat + (t.lat - c0.lat) * k],
        zoom: z0 + (z1 - z0) * k,
      })
      if (progress < 1) outRaf = requestAnimationFrame(step)
      else handOff()
    }
    outRaf = requestAnimationFrame(step)

    function handOff() {
      outRaf = 0
      if (!leaving || !map) return
      leaving = false
      shown = false
      render()
      ctx.hold(null)
      // While fading, keep zooming out along the globe's curve instead of freezing.
      const k = (FOCUS_ZOOM_RATE * FADE_MS) / 1000
      const drop = (ratio / Math.LN2) * (1 - Math.exp(-k))
      map.easeTo({
        zoom: map.getZoom() - drop,
        duration: FADE_MS,
        easing: (x) => (1 - Math.exp(-k * x)) / (1 - Math.exp(-k)),
        essential: true,
      })
      timer = window.setTimeout(() => setCurrent(null), FADE_MS)
    }
  }

  let outRaf = 0
  function cancelOut() {
    cancelAnimationFrame(outRaf)
    outRaf = 0
  }

  /** Vector (basemap) sources of the style, read once it has loaded. */
  let vectorIds: string[] = []
  function tilesLoaded(): boolean {
    if (!map) return true
    return vectorIds.every((id) => {
      try {
        return map!.isSourceLoaded(id)
      } catch {
        return true
      }
    })
  }

  // ---- Zoom-out prefetch ---------------------------------------------------------------------
  // MapLibre only keeps the tiles of the levels it is showing, so the coarser levels passed on
  // the way out (z13 … the globe's scale) are not loaded when the zoom-out starts, and their
  // area shows the style's empty (black) background for a moment. While the map rests on a
  // marker, download those tiles into the browser's HTTP cache (CARTO tiles are cacheable), so
  // the zoom-out only has to read them back.
  const PREFETCH_PARALLEL = 4
  const fetched = new Set<string>()
  let prefetchAbort: AbortController | null = null

  function zoomOutTiles(lat: number, lon: number): string[] {
    if (!map) return []
    const w = container.clientWidth || ctx.size() || 800
    const h = container.clientHeight || w
    const top = Math.floor(map.getZoom()) - 1
    const low = Math.max(0, Math.floor(globeZoom(lat)) - 1)
    const urls: string[] = []
    for (const [id, spec] of Object.entries(map.getStyle()?.sources ?? {})) {
      if (spec.type !== 'vector') continue
      const source = map.getSource(id) as { tiles?: string[]; maxzoom?: number } | undefined
      const templates = source?.tiles ?? ('tiles' in spec ? spec.tiles : undefined)
      if (!templates?.length) continue
      const scheme = 'scheme' in spec ? spec.scheme : undefined
      const maxzoom = source?.maxzoom ?? ('maxzoom' in spec ? spec.maxzoom : undefined) ?? 22
      // From the first level below the current one down to just under the handoff scale.
      for (let z = Math.min(top, maxzoom); z >= low; z--) {
        const n = 2 ** z
        const r = (lat * Math.PI) / 180
        const cx = ((lon + 180) / 360) * n
        const cy = ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n
        // Widest view at this tile level: at map zoom `z`, one tile = 512 px.
        const hx = w / 512 / 2
        const hy = h / 512 / 2
        for (let y = Math.max(0, Math.floor(cy - hy)); y <= Math.min(n - 1, Math.floor(cy + hy)); y++) {
          for (let x = Math.floor(cx - hx); x <= Math.floor(cx + hx); x++) {
            const wx = ((x % n) + n) % n
            const ty = scheme === 'tms' ? n - 1 - y : y
            // Same template MapLibre picks for this tile, so the cache entry matches.
            const url = templates[(wx + ty) % templates.length]
              .replace('{z}', String(z))
              .replace('{x}', String(wx))
              .replace('{y}', String(ty))
            if (!/\{[a-z]+\}/i.test(url)) urls.push(url)
          }
        }
      }
    }
    return urls
  }

  function prefetchOut(id: string) {
    const t = find(id)
    if (!t) return
    prefetchAbort?.abort()
    const ctrl = new AbortController()
    prefetchAbort = ctrl
    const queue = zoomOutTiles(t.lat, t.lon).filter((u) => !fetched.has(u))
    const worker = async () => {
      for (let url = queue.shift(); url && !ctrl.signal.aborted; url = queue.shift()) {
        try {
          const res = await fetch(url, { signal: ctrl.signal })
          // Read the body so the response is fully stored in the cache.
          if (res.ok) await res.arrayBuffer()
          fetched.add(url)
        } catch {
          // Aborted or offline: MapLibre loads the tile itself when needed.
        }
      }
    }
    for (let i = 0; i < PREFETCH_PARALLEL; i++) void worker()
  }

  function sync() {
    if (!ready || !map) return
    const want = ctx.focusId()
    const globeAt = ctx.arrivedId()
    if (want && shown) {
      // Already visible, or zooming out (moving between two list rows passes through "no
      // focus" for an instant): fly to the new marker — zooming out and in again — without
      // going through the globe.
      if (want !== currentId || leaving) {
        leaving = false
        clearTimeout(timer)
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
        if (arrived && currentId) prefetchOut(currentId)
      })
      m.once('load', () => {
        vectorIds = Object.entries(m.getStyle()?.sources ?? {})
          .filter(([, s]) => s.type === 'vector')
          .map(([id]) => id)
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
      prefetchAbort?.abort()
      cancelOut()
      map?.remove()
      map = null
      el.remove()
    },
  }
}
