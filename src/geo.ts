// Map math: cobe globe projection (to place DOM markers over the canvas) and the
// handoff constants shared by the globe and the street-map lens.

const RAD = Math.PI / 180

/** Sphere radius in clip space (`ee` inside cobe). */
const GLOBE_RADIUS = 0.8

/**
 * `markerElevation` used for cobe. Must be 0: with elevation > 0 cobe also draws markers
 * whose projection falls outside the disc, so they reappear as "ghost" dots near the rim
 * when the globe is tilted.
 */
export const MARKER_ELEVATION = 0

/**
 * Safe upper bound for cobe 2.0.x `mapSamples`: the shader only resolves point indices up
 * to bit 2^14, so indices ≥ 32768 are misplaced and land south of asin(1 - 2·32768/N)
 * disappears (40000 → everything south of ~-40° is cut, 60000 → Australia disappears).
 */
export const MAP_SAMPLES_MAX = 32000

/** Globe zoom-out: d(ln scale)/dt = rate × remaining distance (ln), easing out at the end. */
export const FOCUS_ZOOM_RATE = 3

/**
 * Globe zoom-in: constant speed (ln scale / second) so it does not slow down right before
 * the street map takes over at the same speed.
 */
export const ZOOM_IN_SPEED = 4

/** Remaining zoom distance (ln) at which the street map takes over. */
export const HANDOFF_LN = 0.45

/** 3D vector of a lat/lon point, identical to cobe's `U`. */
function toVector(lat: number, lon: number): [number, number, number] {
  const r = lat * RAD
  const a = lon * RAD - Math.PI
  const c = Math.cos(r)
  return [-c * Math.cos(a), Math.sin(r), c * Math.sin(a)]
}

export interface Projected {
  /** 0..1 from the left edge of the canvas. */
  x: number
  /** 0..1 from the top edge of the canvas. */
  y: number
  /** Point faces the camera (not behind the sphere). */
  front: boolean
}

/**
 * Screen position of a cobe marker for a given `phi`/`theta`. Formula taken from cobe 2.x
 * (`aspect` = canvas width / height, no `offset`).
 */
export function projectMarker(
  lat: number,
  lon: number,
  phi: number,
  theta: number,
  scale = 1,
  aspect = 1,
  elevation = MARKER_ELEVATION,
): Projected {
  const [vx, vy, vz] = toVector(lat, lon).map((v) => v * (GLOBE_RADIUS + elevation)) as [
    number,
    number,
    number,
  ]
  const ct = Math.cos(theta)
  const cp = Math.cos(phi)
  const st = Math.sin(theta)
  const sp = Math.sin(phi)
  const c = cp * vx + sp * vz
  const s = sp * st * vx + ct * vy - cp * st * vz
  const depth = -sp * ct * vx + st * vy + cp * ct * vz
  return { x: ((c / aspect) * scale + 1) / 2, y: (-s * scale + 1) / 2, front: depth >= 0 }
}

/** `phi`/`theta` that put a point exactly at the center of the globe. */
export function focusAngles(lat: number, lon: number): { phi: number; theta: number } {
  return { phi: (3 * Math.PI) / 2 - lon * RAD, theta: lat * RAD }
}

/** Inverse of `focusAngles`: the lat/lon at the center of the globe. */
export function centerOf(phi: number, theta: number): { lat: number; lon: number } {
  let lon = (3 * Math.PI) / 2 - phi
  lon = ((((lon + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI
  return { lat: theta / RAD, lon: lon / RAD }
}

/** Shortest signed angle `to - from`, in (-π, π]. */
export function shortestAngle(from: number, to: number): number {
  const tau = 2 * Math.PI
  let d = (to - from) % tau
  if (d > Math.PI) d -= tau
  if (d <= -Math.PI) d += tau
  return d
}

/**
 * MapLibre zoom whose earth radius matches a cobe sphere at `scale` drawn on a canvas
 * `sizePx` wide (cobe radius = 40 % of the canvas side at scale 1, 512 px tiles).
 */
export function mapZoomForScale(lat: number, scale: number, sizePx: number): number {
  const radiusPx = 0.4 * scale * sizePx
  return Math.log2((2 * Math.PI * radiusPx * Math.cos(lat * RAD)) / 512)
}
