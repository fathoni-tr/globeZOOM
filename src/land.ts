// Extra land dots for the cobe globe. cobe's built-in world map is low resolution
// (~1.4°/px), so small islands barely show up once the globe is zoomed in.

/** Polygon ring as `[lon, lat]` pairs (GeoJSON order). */
export type Ring = [number, number][]

function inside(lon: number, lat: number, ring: Ring): boolean {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]
    const [xj, yj] = ring[j]
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) hit = !hit
  }
  return hit
}

/**
 * Fill polygons with `[lat, lon]` dots spaced `step` degrees apart (staggered rows), ready
 * for the `land` option. Rings are simple polygons in `[lon, lat]` order.
 */
export function landDots(rings: Ring[], step = 0.35): [number, number][] {
  if (rings.length === 0) return []
  let minLon = Infinity
  let maxLon = -Infinity
  let minLat = Infinity
  let maxLat = -Infinity
  for (const ring of rings) {
    for (const [lon, lat] of ring) {
      minLon = Math.min(minLon, lon)
      maxLon = Math.max(maxLon, lon)
      minLat = Math.min(minLat, lat)
      maxLat = Math.max(maxLat, lat)
    }
  }
  const out: [number, number][] = []
  let row = 0
  for (let lat = maxLat; lat >= minLat; lat -= step * 0.87, row++) {
    const shift = row % 2 ? step / 2 : 0
    for (let lon = minLon + shift; lon <= maxLon; lon += step) {
      if (rings.some((r) => inside(lon, lat, r))) out.push([lat, lon])
    }
  }
  return out
}

/** Spherical Fibonacci points (cobe's dot pattern) south of `maxLat`, as `[lat, lon]`. */
export function fibonacciCap(maxLat: number, samples: number): [number, number][] {
  const out: [number, number][] = []
  const golden = Math.PI * (3 - Math.sqrt(5))
  const yMax = Math.sin((maxLat * Math.PI) / 180)
  const first = Math.max(0, Math.ceil(((1 - yMax) * samples) / 2 - 0.5))
  for (let i = first; i < samples; i++) {
    const y = 1 - (2 * (i + 0.5)) / samples
    let lon = (((i * golden) % (2 * Math.PI)) * 180) / Math.PI
    if (lon > 180) lon -= 360
    out.push([(Math.asin(y) * 180) / Math.PI, lon])
  }
  return out
}
