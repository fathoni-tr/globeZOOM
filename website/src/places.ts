import { landDots, type GlobeZoomMarker, type Ring } from 'globe-zoom'

type Status = 'Online' | 'Degraded' | 'Offline'

const STATUS_COLOR: Record<Status, string> = {
  Online: '#30d158',
  Degraded: '#ffd60a',
  Offline: '#ff453a',
}

const PLACES: [id: string, name: string, lat: number, lon: number, status: Status][] = [
  ['jkt', 'Jakarta', -6.2088, 106.8456, 'Online'],
  ['bdg', 'Bandung', -6.9175, 107.6191, 'Online'],
  ['smg', 'Semarang', -6.9667, 110.4167, 'Degraded'],
  ['yog', 'Yogyakarta', -7.7956, 110.3695, 'Online'],
  ['sby', 'Surabaya', -7.2575, 112.7521, 'Offline'],
  ['dps', 'Denpasar', -8.6705, 115.2126, 'Online'],
  ['sin', 'Singapore', 1.3521, 103.8198, 'Online'],
  ['tyo', 'Tokyo', 35.6762, 139.6503, 'Degraded'],
  ['syd', 'Sydney', -33.8688, 151.2093, 'Online'],
  ['lon', 'London', 51.5074, -0.1278, 'Online'],
  ['nyc', 'New York', 40.7128, -74.006, 'Offline'],
  ['sfo', 'San Francisco', 37.7595, -122.4367, 'Online'],
]

export const places: (GlobeZoomMarker & { status: Status })[] = PLACES.map(
  ([id, label, lat, lon, status]) => ({
    id,
    label,
    lat,
    lon,
    status,
    sublabel: status,
    color: STATUS_COLOR[status],
  }),
)

// cobe's built-in map is ~1.4°/px, so Java barely shows up when zoomed in. Simplified
// coastline polygons ([lon, lat]) filled with extra dots via `landDots`.
const JAVA: Ring = [
  [105.2, -6.75], [105.8, -6.0], [106.0, -5.9], [106.8, -6.1], [107.6, -6.2], [108.3, -6.25],
  [108.6, -6.7], [109.1, -6.85], [109.7, -6.85], [110.4, -6.95], [110.9, -6.4], [111.4, -6.65],
  [112.1, -6.85], [112.6, -6.95], [112.8, -7.25], [113.2, -7.65], [113.9, -7.65], [114.45, -7.75],
  [114.45, -8.6], [113.8, -8.45], [113.0, -8.35], [112.0, -8.3], [111.0, -8.2], [110.3, -8.05],
  [109.5, -7.75], [108.7, -7.75], [107.8, -7.7], [106.9, -7.4], [106.4, -7.0], [105.7, -6.85],
]
const MADURA: Ring = [[112.7, -6.95], [114.1, -6.85], [114.1, -7.2], [112.8, -7.2]]
const BALI: Ring = [[114.45, -8.1], [115.2, -8.05], [115.7, -8.35], [115.2, -8.85], [114.5, -8.45]]

// Spacing close to cobe's own dots (~1.1° at MAP_SAMPLES_MAX) so Java looks like the rest of the map.
export const javaLand = landDots([JAVA, MADURA, BALI], 0.8)
