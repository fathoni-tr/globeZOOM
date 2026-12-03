import type { GlobeZoomMarker } from 'globe-zoom'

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
