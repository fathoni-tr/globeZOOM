# Third-party notices

globe-zoom is MIT licensed (see [LICENSE](LICENSE)). It builds on the following
projects and data. Thank you to all of them.

## cobe

The globe is rendered by [cobe](https://github.com/shuding/cobe) by Shu Ding,
used as a dependency. The projection math in `src/geo.ts` (`projectMarker`,
`focusAngles`) and the Fibonacci dot pattern in `src/land.ts` follow cobe's
source, so that DOM markers line up exactly with the WebGL dots.

```
MIT License

Copyright (c) 2021 Shu Ding

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## OpenStreetMap

The street map shows data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright),
available under the [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/).
The lens shows this attribution whenever the street map is visible. If you change
the `map.attribution` option, keep the OpenStreetMap credit.

If you point `map.style` at the tiles on `tile.openstreetmap.org`, follow the
[OpenStreetMap tile usage policy](https://operations.osmfoundation.org/policies/tiles/).

## CARTO basemaps

The default map styles (Positron and Dark Matter) and their vector tiles are
provided by [CARTO](https://carto.com/attributions). CARTO asks for an API key
(with free tiers for non-commercial and small commercial use); pass it as
`map.cartoKey`. See the [CARTO basemap terms](https://carto.com/legal/basemap-terms/)
and [pricing](https://carto.com/basemaps/apikey/#pricing), or set `map.style` to
another provider.

## MapLibre GL JS

The street map is rendered by [MapLibre GL JS](https://github.com/maplibre/maplibre-gl-js),
used as a dependency under the
[BSD 3-Clause license](https://github.com/maplibre/maplibre-gl-js/blob/main/LICENSE.txt).
