import createGlobe, { type Globe, type Marker as CobeMarker } from 'cobe'
import { toRgb, type RGB } from './color'
import {
  FOCUS_ZOOM_RATE,
  HANDOFF_LN,
  MAP_SAMPLES_MAX,
  MARKER_ELEVATION,
  ZOOM_IN_SPEED,
  centerOf,
  focusAngles,
  projectMarker,
  shortestAngle,
} from './geo'
import { fibonacciCap } from './land'
import { createLens, type Lens, type LensMarker } from './lens'
import { injectStyles } from './styles'
import type { GlobeView, GlobeZoom, GlobeZoomMarker, GlobeZoomOptions } from './types'

export type * from './types'
export type { RGB, ColorInput } from './color'
export { parseColor } from './color'
export {
  MAP_SAMPLES_MAX,
  centerOf,
  focusAngles,
  mapZoomForScale,
  projectMarker,
  shortestAngle,
} from './geo'
export { fibonacciCap, landDots, type Ring } from './land'
export { CARTO_STYLE, DEFAULT_ATTRIBUTION } from './lens'

const RAD = Math.PI / 180
const THETA_MAX = 1.35
/** Size of the dots covering cobe's Antarctica (`hideSouthPole`). */
const SOUTH_POLE_DOT = 0.013
/**
 * While travelling to a focused marker, the zoom is capped at `TRAVEL_VIEW / distance`
 * (radians): the visible half-angle at scale `s` is about 1.25 / s, so this keeps the marker
 * comfortably inside the view.
 */
const TRAVEL_VIEW = 1
const easeInOut = (k: number) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2)
const easeOut = (k: number) => 1 - (1 - k) ** 3

const THEME = {
  dark: {
    base: [0.21, 0.21, 0.2275] as RGB,
    marker: [0.04, 0.52, 1] as RGB,
    glow: [0.11, 0.11, 0.118] as RGB,
    land: [0.96, 0.96, 0.97] as RGB,
    ocean: [0.02, 0.02, 0.02] as RGB,
    stroke: '#1c1c1e',
    diffuse: 1.4,
    mapBrightness: 7,
  },
  light: {
    base: [1, 1, 1] as RGB,
    marker: [0, 0.44, 0.89] as RGB,
    glow: [1, 1, 1] as RGB,
    land: [0.37, 0.37, 0.38] as RGB,
    ocean: [1, 1, 1] as RGB,
    stroke: '#ffffff',
    diffuse: 0.5,
    mapBrightness: 1.4,
  },
}

function resolve(o: GlobeZoomOptions) {
  const dark = o.dark ?? true
  const theme = dark ? THEME.dark : THEME.light
  const scale = o.scale ?? 1
  return {
    markers: o.markers ?? [],
    focusId: o.focusId ?? null,
    interactive: o.interactive ?? false,
    draggable: o.draggable ?? true,
    dark,
    speed: o.speed ?? 0.12,
    start: o.start ?? { lat: 0, lon: 0 },
    tilt: o.tilt ?? 0.18,
    markerSize: o.markerSize ?? 0.016,
    scale,
    focusScale: o.focusScale ?? 8,
    intro: o.intro,
    maxDpr: o.maxDpr ?? 1.5,
    mapSamples: Math.min(o.mapSamples ?? 16000, MAP_SAMPLES_MAX),
    land: o.land ?? [],
    landSize: o.landSize ?? 0.01,
    hideSouthPole: o.hideSouthPole ?? false,
    mask: o.mask ?? true,
    baseColor: toRgb(o.baseColor, theme.base),
    markerColor: toRgb(o.markerColor, theme.marker),
    glowColor: toRgb(o.glowColor, theme.glow),
    landColor: toRgb(o.landColor, theme.land),
    oceanColor: toRgb(o.oceanColor, theme.ocean),
    stroke: theme.stroke,
    diffuse: o.diffuse ?? theme.diffuse,
    mapBrightness: o.mapBrightness ?? theme.mapBrightness,
    map: o.map ?? {},
    label: o.label ?? 'Globe',
    onHover: o.onHover,
    onSelect: o.onSelect,
    onArrive: o.onArrive,
  }
}

type Resolved = ReturnType<typeof resolve>

const sameRgb = (a: RGB, b: RGB) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2]

function sameColor(a: GlobeZoomMarker['color'], b: GlobeZoomMarker['color']): boolean {
  if (a === b) return true
  if (Array.isArray(a) && Array.isArray(b)) return sameRgb(a, b)
  return false
}

function sameMarkers(a: GlobeZoomMarker[], b: GlobeZoomMarker[]): boolean {
  if (a === b) return true
  if (a.length !== b.length) return false
  return a.every((m, i) => {
    const n = b[i]
    return (
      m.id === n.id &&
      m.lat === n.lat &&
      m.lon === n.lon &&
      m.label === n.label &&
      m.sublabel === n.sublabel &&
      sameColor(m.color, n.color)
    )
  })
}

function sameLand(a: [number, number][], b: [number, number][]): boolean {
  if (a === b) return true
  if (a.length !== b.length) return false
  return a.every((p, i) => p[0] === b[i][0] && p[1] === b[i][1])
}

function prefersReducedMotion(): boolean {
  return typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Mount a dotted globe into `container` that zooms into `focusId` and hands off to a
 * street map. Returns a handle to update options and destroy it.
 */
export function createGlobeZoom(container: HTMLElement, options: GlobeZoomOptions = {}): GlobeZoom {
  injectStyles()
  let raw: GlobeZoomOptions = { ...options }
  let o: Resolved = resolve(raw)

  // The globe still spins with reduced motion, but a gentler version (shorter & slower).
  const reduced = prefersReducedMotion()
  const calm = reduced ? 0.5 : 1

  // ---- DOM -------------------------------------------------------------------------------
  const root = document.createElement('div')
  root.setAttribute('role', 'group')
  const canvas = document.createElement('canvas')
  canvas.className = 'gz-canvas'
  canvas.setAttribute('aria-hidden', 'true')
  root.append(canvas)
  container.append(root)

  // ---- Animation state (mutated every frame, outside any framework reactivity) -----------
  const buttons = new Map<string, HTMLButtonElement>()
  let globe: Globe | null = null
  let phi = 0
  let theta = 0
  let zoom = 1
  /** Zoom when marker sizes were last computed. */
  let markerZoom = 1
  let size = 0
  let dirty = true
  let hovering = false
  let dragX: number | null = null
  let dragY = 0
  /** Resting tilt: result of the last vertical drag (starts at `tilt`). */
  let restTheta = 0
  /** Globe is rotating / zooming to the focus: dots move under the cursor, ignore hover. */
  let settling = false
  let arrivedId: string | null = null
  /** Current zoom-in speed (ln scale / second). */
  let zoomVel = 0
  /** Marker held by the street-map lens: the globe stays zoomed on it until the lens hides. */
  let holdId: string | null = null
  let lens: Lens | null = null

  const globeFocus = () => o.focusId ?? holdId

  // ---- Markers -----------------------------------------------------------------------------
  let staticDots: CobeMarker[] = []
  function buildStaticDots() {
    staticDots = []
    if (o.hideSouthPole) {
      // Fixed size (not tied to `landSize`) so the cover never shows gaps.
      for (const location of fibonacciCap(-61, 150000)) {
        staticDots.push({ location, size: SOUTH_POLE_DOT, color: o.oceanColor })
      }
    }
    for (const [lat, lon] of o.land) {
      staticDots.push({ location: [lat, lon], size: o.landSize, color: o.landColor })
    }
  }

  function cobeMarkers(): CobeMarker[] {
    // Markers keep a constant on-screen size while zooming (cobe sizes grow with the sphere).
    const shrink = o.intro ? 1 : Math.max(zoom, o.scale) / o.scale
    const focus = globeFocus()
    return staticDots.concat(
      o.markers.map((m) => ({
        location: [m.lat, m.lon] as [number, number],
        size: (m.id === focus ? o.markerSize * 1.4 : o.markerSize) / shrink,
        color: toRgb(m.color, o.markerColor),
      })),
    )
  }

  function lensMarkers(): LensMarker[] {
    return o.markers.map((m) => ({
      id: m.id,
      lat: m.lat,
      lon: m.lon,
      label: m.label,
      sublabel: m.sublabel,
      color: toRgb(m.color, o.markerColor),
    }))
  }

  function syncButtons() {
    const wanted = o.interactive ? o.markers.filter((m) => m.label) : []
    const keep = new Set(wanted.map((m) => m.id))
    for (const [id, el] of buttons) {
      if (!keep.has(id)) {
        el.remove()
        buttons.delete(id)
      }
    }
    const focus = globeFocus()
    for (const m of wanted) {
      let el = buttons.get(m.id)
      if (!el) {
        el = document.createElement('button')
        el.type = 'button'
        // Pointer only: provide a keyboard path elsewhere (e.g. a list of the same markers).
        el.tabIndex = -1
        el.className = 'gz-marker'
        const id = m.id
        el.addEventListener('click', () => o.onSelect?.(id))
        el.addEventListener('pointerenter', () => {
          if (!settling) o.onHover?.(id)
        })
        root.append(el)
        buttons.set(id, el)
      }
      el.setAttribute('aria-label', m.sublabel ? `${m.label}, ${m.sublabel}` : (m.label ?? ''))
      el.classList.toggle('gz-focus', m.id === focus)
      const tip = document.createElement('span')
      tip.className = 'gz-tip'
      tip.textContent = m.label ?? ''
      if (m.sublabel) {
        const sub = document.createElement('span')
        sub.className = 'gz-sub'
        sub.textContent = ` · ${m.sublabel}`
        tip.append(sub)
      }
      el.replaceChildren(tip)
    }
    // Keep the lens above the markers.
    if (lens) root.append(root.querySelector('.gz-lens')!)
    dirty = true
  }

  function applyRoot() {
    const fixed = !!globeFocus() || !!o.intro || !o.draggable
    root.className = [
      'gz-root',
      o.dark ? 'gz-dark' : 'gz-light',
      o.mask ? 'gz-masked' : '',
      fixed ? 'gz-pan' : 'gz-drag',
    ]
      .filter(Boolean)
      .join(' ')
    root.setAttribute('aria-label', o.label)
  }

  function pushMarkers() {
    markerZoom = zoom
    globe?.update({ markers: cobeMarkers() })
    dirty = true
  }

  function place() {
    for (const m of o.markers) {
      const el = buttons.get(m.id)
      if (!el) continue
      const p = projectMarker(m.lat, m.lon, phi, theta, zoom)
      const inside = p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1
      el.style.transform = `translate(${p.x * size}px, ${p.y * size}px)`
      el.style.visibility = p.front && inside ? 'visible' : 'hidden'
    }
  }

  // ---- Intro mode ----------------------------------------------------------------------------
  const intro = o.intro
  const INTRO_SPIN = 2.6 * (reduced ? 0.4 : 1)
  const INTRO_MS = (intro?.duration ?? 3200) * (reduced ? 1.4 : 1)
  const fromScale = intro?.fromScale ?? o.scale

  /** Final intro angles: `home` shifted `offsetPx` to the right of the center at `scale`. */
  function homeAngles(h: { lat: number; lon: number }) {
    const radiusPx = 0.4 * o.scale * size
    const offset = intro?.offsetPx ?? 0
    const d = radiusPx > 0 ? Math.asin(Math.min(0.9, offset / radiusPx)) : 0
    return { phi: focusAngles(h.lat, h.lon).phi + d, theta: h.lat * RAD }
  }

  // ---- Setup -------------------------------------------------------------------------------
  applyRoot()
  buildStaticDots()
  size = root.clientWidth
  if (intro) {
    phi = homeAngles(intro.home).phi - INTRO_SPIN
    theta = o.tilt
    zoom = fromScale
  } else {
    ;({ phi } = focusAngles(o.start.lat, o.start.lon))
    theta = o.tilt
    restTheta = o.tilt
    zoom = o.scale
  }
  markerZoom = zoom

  globe = createGlobe(canvas, {
    devicePixelRatio: Math.min(window.devicePixelRatio || 1, o.maxDpr),
    width: size,
    height: size,
    phi,
    theta,
    scale: zoom,
    dark: o.dark ? 1 : 0,
    diffuse: o.diffuse,
    mapSamples: o.mapSamples,
    mapBrightness: o.mapBrightness,
    baseColor: o.baseColor,
    markerColor: o.markerColor,
    markerElevation: MARKER_ELEVATION,
    glowColor: o.glowColor,
    markers: cobeMarkers(),
  })
  requestAnimationFrame(() => canvas.classList.add('gz-shown'))

  if (o.map !== false && !intro) {
    lens = createLens(root, o.map, {
      dark: o.dark,
      markers: lensMarkers,
      focusId: () => o.focusId,
      arrivedId: () => arrivedId,
      view,
      size: () => size,
      focusScale: () => o.focusScale,
      baseScale: () => o.scale,
      strokeColor: () =>
        getComputedStyle(root).getPropertyValue('--_gz-s').trim() || o.stroke,
      hold(id) {
        if (holdId === id) return
        holdId = id
        applyRoot()
        syncButtons()
        pushMarkers()
      },
    })
  }
  syncButtons()

  const ro = new ResizeObserver(() => {
    size = root.clientWidth
    globe?.update({ width: size, height: size })
    lens?.resize()
    dirty = true
  })
  ro.observe(root)

  /**
   * Zoom to aim for while heading to `t`: `focusScale` once centered, but when the marker is
   * still far from the center (e.g. switching focus while zoomed in) only as far as keeps it
   * in view, so the globe zooms out, travels, and zooms back in instead of sliding across
   * at full zoom.
   */
  function focusGoal(t: { lat: number; lon: number }): number {
    const c = centerOf(phi, theta)
    const a = c.lat * RAD
    const b = t.lat * RAD
    const cos =
      Math.sin(a) * Math.sin(b) + Math.cos(a) * Math.cos(b) * Math.cos((t.lon - c.lon) * RAD)
    const d = Math.acos(Math.max(-1, Math.min(1, cos)))
    return d < 1e-6 ? o.focusScale : Math.min(o.focusScale, Math.max(o.scale, TRAVEL_VIEW / d))
  }

  // ---- Frame loop --------------------------------------------------------------------------
  let raf = 0
  let last = performance.now()
  let introStart: number | null = null

  function frame(t: number) {
    raf = requestAnimationFrame(frame)
    const dt = Math.min(0.05, (t - last) / 1000)
    last = t
    const focus = globeFocus()
    const target = focus ? o.markers.find((m) => m.id === focus) : undefined
    settling = false
    if (!intro) {
      // Zoom into the focused marker, back out when the focus goes away. Interpolated in log
      // space so the zoom rate feels even (not fast at first, then crawling).
      const lg = Math.log(target ? focusGoal(target) : o.scale)
      const lz = Math.log(zoom)
      const gap = lg - lz
      if (Math.abs(gap) > 1e-3) {
        if (gap > 0) {
          // In: short acceleration, then constant speed (no slowdown before the handoff).
          zoomVel += (ZOOM_IN_SPEED - zoomVel) * (1 - Math.exp(-dt * 12))
          zoom = Math.exp(lz + Math.min(gap, zoomVel * dt))
        } else {
          zoomVel = 0
          zoom = Math.exp(lz + gap * (1 - Math.exp(-dt * FOCUS_ZOOM_RATE)))
        }
        settling = Math.abs(gap) > 0.05
        dirty = true
      } else {
        zoomVel = 0
      }
    }
    if (target) {
      // Rotate smoothly until the marker is exactly at the center.
      const goal = focusAngles(target.lat, target.lon)
      const dp = shortestAngle(phi, goal.phi)
      const dth = goal.theta - theta
      if (Math.abs(dp) > 1e-4 || Math.abs(dth) > 1e-4) {
        const k = 1 - Math.exp(-dt * 5)
        phi += dp * k
        theta += dth * k
        settling ||= Math.abs(dp) > 0.01
        dirty = true
      }
    } else if (intro) {
      introStart ??= t
      const elapsed = t - introStart
      const k = Math.min(1, elapsed / INTRO_MS)
      const end = homeAngles(intro.home)
      // Spin to `home` while growing; once there, sway gently (never fully still).
      const sway = k < 1 ? 0 : 0.035 * calm * Math.sin(((elapsed - INTRO_MS) / 1000) * 0.45)
      phi = end.phi - INTRO_SPIN * (1 - easeInOut(k)) + sway
      theta = o.tilt + (end.theta - o.tilt) * easeInOut(k)
      zoom = fromScale + (o.scale - fromScale) * easeOut(k)
      dirty = true
    } else if (dragX === null && !(o.interactive && hovering)) {
      phi += o.speed * calm * dt
      // Return to the user's last tilt after centering on a marker.
      theta += (restTheta - theta) * (1 - Math.exp(-dt * 2 * calm))
      dirty = true
    }
    // Report once when centered & fully zoomed (the street map follows).
    const at = target && !intro && Math.log(o.focusScale / zoom) < HANDOFF_LN ? target.id : null
    if (at !== arrivedId) {
      arrivedId = at
      o.onArrive?.(at)
      lens?.sync()
    }
    if (!dirty || !globe) return
    dirty = false
    if (!intro && Math.abs(zoom - markerZoom) / zoom > 0.02) pushMarkers()
    globe.update({ phi, theta, scale: zoom })
    place()
  }

  function run() {
    cancelAnimationFrame(raf)
    last = performance.now()
    raf = requestAnimationFrame(frame)
  }

  // WebGL never pauses on its own: stop the loop when off-screen or the tab is hidden.
  let onScreen = true
  const io = new IntersectionObserver(([e]) => {
    onScreen = e.isIntersecting
    if (onScreen && !document.hidden) run()
    else cancelAnimationFrame(raf)
  })
  io.observe(root)
  function onVisibility() {
    if (document.hidden || !onScreen) cancelAnimationFrame(raf)
    else run()
  }
  document.addEventListener('visibilitychange', onVisibility)
  run()

  // ---- Pointer -----------------------------------------------------------------------------
  function onPointerDown(e: PointerEvent) {
    if (!o.draggable || globeFocus() || intro || (e.target as HTMLElement).closest('.gz-marker'))
      return
    dragX = e.clientX
    dragY = e.clientY
    root.setPointerCapture(e.pointerId)
  }
  function onPointerMove(e: PointerEvent) {
    if (dragX === null || size === 0) return
    // Drag in any direction; slower when zoomed so the point stays under the cursor.
    const k = Math.PI / (size * zoom)
    phi += (e.clientX - dragX) * k
    theta = Math.max(-THETA_MAX, Math.min(THETA_MAX, theta + (e.clientY - dragY) * k))
    restTheta = theta
    dragX = e.clientX
    dragY = e.clientY
    dirty = true
  }
  function onPointerUp() {
    dragX = null
  }
  function onPointerEnter() {
    hovering = true
  }
  function onPointerLeave() {
    hovering = false
    o.onHover?.(null)
  }
  root.addEventListener('pointerdown', onPointerDown)
  root.addEventListener('pointermove', onPointerMove)
  root.addEventListener('pointerup', onPointerUp)
  root.addEventListener('pointercancel', onPointerUp)
  root.addEventListener('pointerenter', onPointerEnter)
  root.addEventListener('pointerleave', onPointerLeave)

  // ---- Public API --------------------------------------------------------------------------
  function view(): GlobeView {
    return { ...centerOf(phi, theta), scale: zoom, speed: zoomVel }
  }

  function update(next: Partial<GlobeZoomOptions>) {
    const prev = o
    raw = { ...raw, ...next }
    o = resolve(raw)
    // Wrappers pass fresh arrays on every update: keep the previous ones when equal.
    if (!sameMarkers(prev.markers, o.markers)) o.markers = [...o.markers]
    else o.markers = prev.markers
    if (sameLand(prev.land, o.land)) o.land = prev.land

    const markersChanged = prev.markers !== o.markers
    const focusChanged = prev.focusId !== o.focusId
    const dotsChanged =
      prev.land !== o.land ||
      prev.landSize !== o.landSize ||
      prev.hideSouthPole !== o.hideSouthPole ||
      !sameRgb(prev.landColor, o.landColor) ||
      !sameRgb(prev.oceanColor, o.oceanColor)
    const lookChanged =
      prev.dark !== o.dark ||
      prev.diffuse !== o.diffuse ||
      prev.mapBrightness !== o.mapBrightness ||
      prev.mapSamples !== o.mapSamples ||
      prev.maxDpr !== o.maxDpr ||
      !sameRgb(prev.baseColor, o.baseColor) ||
      !sameRgb(prev.markerColor, o.markerColor) ||
      !sameRgb(prev.glowColor, o.glowColor)

    if (dotsChanged) buildStaticDots()
    if (lookChanged) {
      globe?.update({
        devicePixelRatio: Math.min(window.devicePixelRatio || 1, o.maxDpr),
        dark: o.dark ? 1 : 0,
        diffuse: o.diffuse,
        mapSamples: o.mapSamples,
        mapBrightness: o.mapBrightness,
        baseColor: o.baseColor,
        markerColor: o.markerColor,
        glowColor: o.glowColor,
      })
    }
    if (
      markersChanged ||
      focusChanged ||
      dotsChanged ||
      lookChanged ||
      prev.markerSize !== o.markerSize ||
      prev.scale !== o.scale
    ) {
      pushMarkers()
    }
    if (markersChanged || focusChanged || prev.interactive !== o.interactive) syncButtons()
    applyRoot()
    if (markersChanged || lookChanged) lens?.refresh()
    if (focusChanged || markersChanged) lens?.sync()
    dirty = true
  }

  function destroy() {
    cancelAnimationFrame(raf)
    io.disconnect()
    ro.disconnect()
    document.removeEventListener('visibilitychange', onVisibility)
    lens?.destroy()
    lens = null
    globe?.destroy()
    globe = null
    buttons.clear()
    root.remove()
  }

  return { update, view, destroy }
}
