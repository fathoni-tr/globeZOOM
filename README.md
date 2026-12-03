

https://github.com/user-attachments/assets/e349f18c-7b07-487e-8359-fbf44e9cded8




<p align="center">A dotted WebGL globe that zooms into a place<br/>and hands off, without a pause, to a street map.</p>

<p align="center">Vanilla TS core, plus Svelte 5 and React wrappers.</p>

---

- [**Demo**](https://globezoomcore.vercel.app): hover a city to zoom from the globe down to its streets.

## How it works

- Hover or select a marker: the globe rotates it to the center and zooms in at a constant speed.
- Right before the zoom ends, a [MapLibre](https://maplibre.org) street map appears at exactly the
  same center and scale and keeps zooming at the same speed, down to street level.
- Clear the focus: the map zooms back out to the globe's scale, arrives at the speed the globe
  starts zooming out with, then fades out while the globe takes over.

Built on [cobe](https://github.com/shuding/cobe). Map data ©
[OpenStreetMap](https://www.openstreetmap.org/copyright) contributors.

## Install

```sh
pnpm add globe-zoom
```

`cobe` and `maplibre-gl` are installed with it. MapLibre is only downloaded by the browser
(dynamic import) once the page has settled, so the globe itself stays light.

## Quick Start

```html
<div id="globe" style="width: 600px"></div>
```

```js
import { createGlobeZoom } from 'globe-zoom'
// Vite: ship MapLibre's worker as an asset.
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'

const globe = createGlobeZoom(document.getElementById('globe'), {
  interactive: true,
  markers: [
    { id: 'jkt', lat: -6.2088, lon: 106.8456, label: 'Jakarta', sublabel: 'Online', color: '#30d158' },
    { id: 'tyo', lat: 35.6762, lon: 139.6503, label: 'Tokyo', color: [1, 0.84, 0.04] },
  ],
  start: { lat: -7, lon: 110 },
  map: { workerUrl, cartoKey: 'YOUR_CARTO_KEY' },
  onHover: (id) => globe.update({ focusId: id }),
  onSelect: (id) => console.log('selected', id),
})

// Zoom into a marker (and to the street map), or back out:
globe.update({ focusId: 'jkt' })
globe.update({ focusId: null })

// To destroy the instance and bindings:
// `globe.destroy()`
```

The container sets the width; the globe is always square.

## Svelte

```svelte
<script>
  import { GlobeZoom } from 'globe-zoom/svelte'
  import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
  import { markers } from './places'

  let hoverId = $state(null)
  let selectedId = $state(null)
</script>

<GlobeZoom
  {markers}
  focusId={hoverId ?? selectedId}
  interactive
  map={{ workerUrl }}
  onHover={(id) => (hoverId = id)}
  onSelect={(id) => (selectedId = id)}
/>
```

## React

```jsx
import { useState } from 'react'
import { GlobeZoom } from 'globe-zoom/react'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'

export function Places({ markers }) {
  const [hoverId, setHoverId] = useState(null)
  const [selectedId, setSelectedId] = useState(null)
  return (
    <GlobeZoom
      markers={markers}
      focusId={hoverId ?? selectedId}
      interactive
      map={{ workerUrl }}
      onHover={setHoverId}
      onSelect={setSelectedId}
    />
  )
}
```

Both wrappers pass every prop to `update()`; the core only reacts to what actually changed, so
inline arrays and callbacks are fine. A `ref` / `bind:this` exposes `view()`.

## Options

| Option | Default | |
| --- | --- | --- |
| `markers` | `[]` | `{ id, lat, lon, label?, sublabel?, color? }`. `color` is `[r, g, b]` (0..1) or a CSS hex / `rgb()` string. |
| `focusId` | `null` | Marker to rotate to and zoom into. `null` = free spin. |
| `interactive` | `false` | Clickable markers with tooltips (markers need a `label`). |
| `draggable` | `true` | Drag to rotate while not focused. |
| `dark` | `true` | Dark or light palette. |
| `speed` | `0.12` | Auto-rotation, radians per second. |
| `start` | `{ lat: 0, lon: 0 }` | Point facing the camera at start. |
| `tilt` | `0.18` | Initial tilt in radians. |
| `scale` / `focusScale` | `1` / `8` | Globe scale at rest / right before the street map takes over. |
| `markerSize` | `0.016` | cobe marker size. Markers keep their on-screen size while zooming. |
| `mapSamples` | `16000` | Land dot density, clamped to `MAP_SAMPLES_MAX` (32000). |
| `land`, `landSize` | `[]`, `0.01` | Extra land dots `[lat, lon]`, e.g. from `landDots(polygons)`. |
| `hideSouthPole` | `false` | Cover cobe's Antarctica, which turns into dotted lines when tilted. The cover can show as a dark cap at the rim, so it suits globes cropped at the bottom. |
| `mask` | `true` | Soft circular edge so a zoomed globe or map never shows a square canvas. |
| `baseColor`, `markerColor`, `glowColor`, `landColor`, `oceanColor`, `diffuse`, `mapBrightness` | theme | cobe look. |
| `maxDpr` | `1.5` | Device pixel ratio cap (cobe's shader is heavy). |
| `intro` | – | `{ home, offsetPx?, fromScale?, duration? }`: decorative mode that spins and grows into `home`, then sways. Disables the map. |
| `map` | `{}` | Street-map lens options (below), or `false` to disable it. |
| `label` | `'Globe'` | Accessible name of the globe group. |
| `onHover`, `onSelect`, `onArrive` | – | Marker hovered (`null` on leave), clicked, fully zoomed into. |

`start`, `intro` and `map` are read once, at creation.

### Street map (`map`)

| Option | Default | |
| --- | --- | --- |
| `workerUrl` | – | URL of `maplibre-gl/dist/maplibre-gl-worker.mjs`. Needed with most bundlers. |
| `cartoKey` | – | [CARTO basemaps](https://carto.com/basemaps/apikey/) key for the default styles. |
| `style` | CARTO Positron / Dark Matter | Any MapLibre style URL or object. |
| `zoom` | `14` | Street-level zoom to fly to. |
| `attribution` | OSM + CARTO | HTML shown while the map is visible. Keep the OpenStreetMap credit. |
| `load` | `import('maplibre-gl')` | Custom MapLibre loader. |
| `delay` | `400` | Milliseconds before MapLibre is downloaded. |

If MapLibre or the tiles fail to load (offline), the globe keeps working without the lens.

## Theming

Tooltips and the attribution read CSS custom properties from the container or any ancestor:

```css
.my-globe {
  --gz-surface: #1c1c1e;
  --gz-label: #f5f5f7;
  --gz-label-2: #98989d;
  --gz-separator: #38383a;
  --gz-font: Inter, sans-serif;
}
```

## Accessibility

Globe markers are pointer-only (`tabindex="-1"`): they move, hide behind the sphere and are
hard to reach by keyboard. Render the same places as a list too, like the demo in `website/`,
and drive `focusId` from it on hover and focus. With `prefers-reduced-motion`, the globe
still turns, only slower and over a shorter arc.

## Development

```sh
pnpm install
pnpm build          # dist/: core, React wrapper, Svelte wrapper, types
pnpm dev            # builds the library, then runs the demo in website/ (Vite + Svelte)
```

Put your CARTO key in `website/.env.local` as `VITE_CARTO_KEY` (see `website/.env.example`).

## Contributing

Contributions are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) and follow the
[Code of Conduct](CODE_OF_CONDUCT.md).

## Acknowledgment

This project is built on & inspired by the great work of:

- [cobe](https://github.com/shuding/cobe) by Shu Ding, the 5KB WebGL globe that renders
  everything here. The marker projection math follows cobe's source.
- [MapLibre GL JS](https://github.com/maplibre/maplibre-gl-js), which renders the street map.

Map data from:

- © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, available under the
  Open Database License (ODbL).
- Basemap styles and tiles by © [CARTO](https://carto.com/attributions).

Full third-party notices in [NOTICE.md](NOTICE.md).

## License

The MIT License.
