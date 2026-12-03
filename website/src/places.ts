import type { GlobeZoomMarker } from 'globe-zoom'

type Status = 'Online' | 'Degraded' | 'Offline'

const STATUS_COLOR: Record<Status, string> = {
  Online: '#30d158',
  Degraded: '#ffd60a',
  Offline: '#ff453a',
}

const PLACES: [id: string, name: string, lat: number, lon: number, status: Status][] = [
  ['jkt', 'Jakarta', -6.2088, 106.8456, 'Online'],
  ['sin', 'Singapore', 1.3521, 103.8198, 'Online'],
  ['tyo', 'Tokyo', 35.6762, 139.6503, 'Degraded'],
  ['sel', 'Seoul', 37.5665, 126.978, 'Online'],
  ['syd', 'Sydney', -33.8688, 151.2093, 'Online'],
  ['bom', 'Mumbai', 19.076, 72.8777, 'Offline'],
  ['dxb', 'Dubai', 25.2048, 55.2708, 'Online'],
  ['cai', 'Cairo', 30.0444, 31.2357, 'Degraded'],
  ['lon', 'London', 51.5074, -0.1278, 'Online'],
  ['sao', 'São Paulo', -23.5505, -46.6333, 'Online'],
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
