# Contributing to globe-zoom

Thanks for taking the time to help. Bug reports, fixes, docs and demo improvements are all
welcome.

By taking part you agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## Reporting bugs

Open an [issue](https://github.com/fathoni-tr/globeZOOM/issues) with:

- what you did, what you expected and what happened instead,
- browser and OS (the globe is WebGL, so GPU / driver details can matter),
- the options you passed to `createGlobeZoom` or the wrapper, ideally a minimal reproduction,
- console errors, if any.

For larger changes or new options, please open an issue first so we can agree on the API
before you spend time on it.

## Development setup

Requirements: Node.js `^20.19.0 || >=22.12.0` and pnpm 9.

```sh
git clone https://github.com/fathoni-tr/globeZOOM.git
cd globeZOOM
pnpm install
pnpm dev            # builds the library, then runs the demo in website/
```

To see the street map with your own CARTO key, copy `website/.env.example` to
`website/.env.local` and fill in `VITE_CARTO_KEY`. Never commit `.env.local`.

## Project layout

```
src/
  index.ts          createGlobeZoom(): globe, markers, zoom, frame loop
  lens.ts           MapLibre street-map lens and the zoom handoff
  geo.ts            projection math (follows cobe) and handoff constants
  land.ts           extra land dots (landDots, fibonacciCap)
  color.ts          color parsing
  styles.ts         injected stylesheet (gz-* classes, --gz-* variables)
  types.ts          public options and types
  svelte/           Svelte 5 wrapper, shipped as source
  react/            React wrapper
scripts/build.js    esbuild + tsc declarations into dist/
website/            demo (Vite + Svelte)
```

## Guidelines

- **Keep the core framework-agnostic.** All behavior lives in `src/index.ts` and `src/lens.ts`.
  The Svelte and React wrappers only forward props to `update()`; keep them thin.
- **Keep the two wrappers in sync.** A new option should work the same way from vanilla JS,
  Svelte and React, and be documented in the options table in the README.
- **Mind the handoff.** The globe and the map share speeds and scales (`FOCUS_ZOOM_RATE`,
  `ZOOM_IN_SPEED`, `HANDOFF_LN`, `mapZoomForScale`). If you change one side, check that zooming
  in and out still has no pause or jump.
- **Performance.** The frame loop runs every animation frame: avoid allocations and DOM reads
  there, and keep pausing when off-screen or in a hidden tab.
- **Accessibility.** Respect `prefers-reduced-motion`, keep accessible names on markers, and
  keep the keyboard path (a list driving `focusId`) working in the demo.
- **Attribution.** Do not remove or hide the OpenStreetMap credit. Changes to third-party
  usage (new tile providers, new dependencies with notices) must update `NOTICE.md`.
- **Dependencies.** Please discuss new runtime dependencies in an issue first.
- **No secrets.** API keys and tokens never go into source, docs or the demo.

## Before opening a pull request

There is no automated test suite yet, so please run these and try the demo by hand:

```sh
pnpm check                              # TypeScript, library
pnpm build                              # dist/ builds
pnpm --filter globe-zoom-site check     # svelte-check, demo
pnpm --filter globe-zoom-site build     # demo builds
```

In the demo, check at least: hover a place to zoom in until the street map takes over, move
to another place while zoomed in, move away to zoom back out, drag the globe, and the same with
reduced motion turned on.

## Pull requests

- Branch from `main` and keep each pull request focused on one change.
- Use [Conventional Commits](https://www.conventionalcommits.org) for commit messages, e.g.
  `feat: add arc option`, `fix: keep markers visible after resize`, `docs: …`.
- Describe what changed, why, and how you tested it. Add a screenshot or short clip for
  visual changes.
- Update the README (and `NOTICE.md` if needed) in the same pull request.

## License

By contributing, you agree that your contributions are licensed under the [MIT License](LICENSE).
