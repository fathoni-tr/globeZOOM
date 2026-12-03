<script lang="ts">
  import { GlobeZoom, MAP_SAMPLES_MAX } from 'globe-zoom/svelte'
  import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
  import { javaLand, places } from './places'

  let selectedId = $state<string | null>(null)
  /** Place under the pointer (list row or globe dot): the globe zooms there. */
  let hoverId = $state<string | null>(null)
  const focusId = $derived(hoverId ?? selectedId)
  const selected = $derived(places.find((p) => p.id === selectedId) ?? null)

  const toggle = (id: string) => (selectedId = selectedId === id ? null : id)
</script>

<main>
  <aside class="dock">
    <GlobeZoom
      markers={places}
      {focusId}
      interactive
      land={javaLand}
      landSize={0.009}
      start={{ lat: -7.3, lon: 110 }}
      mapSamples={MAP_SAMPLES_MAX}
      map={{ workerUrl, cartoKey: import.meta.env.VITE_CARTO_KEY }}
      label="Globe with {places.length} places. Click a dot to select it."
      onHover={(id) => (hoverId = id)}
      onSelect={toggle}
    />
  </aside>

  <section class="panel">
    <div class="inner">
      <header>
        <h1>globe-zoom</h1>
        <p class="lead">
          A dotted WebGL globe that zooms into a place and hands off, without a pause, to a street
          map. Hover a place below or a dot on the globe.
        </p>
        <pre><code>pnpm add globe-zoom</code></pre>
      </header>

      <ul aria-label="Places">
        {#each places as p (p.id)}
          <li>
            <button
              type="button"
              class:active={p.id === focusId}
              aria-pressed={p.id === selectedId}
              onpointerenter={() => (hoverId = p.id)}
              onpointerleave={() => (hoverId = null)}
              onfocus={() => (hoverId = p.id)}
              onblur={() => (hoverId = null)}
              onclick={() => toggle(p.id)}
            >
              <span class="dot" style="background: {p.color}" aria-hidden="true"></span>
              <span class="name">{p.label}</span>
              <span class="status">{p.status}</span>
            </button>
          </li>
        {/each}
      </ul>

      <p class="selected" aria-live="polite">
        {#if selected}
          Selected <strong>{selected.label}</strong>. The globe stays on it until you click it
          again.
        {:else}
          Nothing selected.
        {/if}
      </p>

      <footer>
        Globe rendered with <a href="https://github.com/shuding/cobe">cobe</a> by Shu Ding. Street
        map by <a href="https://maplibre.org">MapLibre GL JS</a>, map data ©
        <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, tiles ©
        <a href="https://carto.com/attributions">CARTO</a>.
        <br />
        <a href="https://github.com/fathoni-tr/globeZOOM">Source on GitHub</a>
      </footer>
    </div>
  </section>
</main>

<style>
  /* Globe size: grows with the viewport, capped by height so the top never hits the title. */
  main {
    --dock: min(58vw, 1040px, (100dvh - 6rem) * 1.25);
    min-height: 100dvh;
  }
  /* Large globe, partly off the bottom-left corner. */
  .dock {
    position: fixed;
    left: 0;
    bottom: 0;
    width: var(--dock);
    translate: -14% 16%;
  }
  /* The rest of the width, beside the visible part of the globe; content centered in it. */
  .panel {
    position: relative;
    z-index: 1;
    margin-left: calc(var(--dock) * 0.76);
    padding: 4rem 2rem;
    pointer-events: none;
  }
  .inner {
    max-width: 30rem;
    margin-inline: auto;
    pointer-events: auto;
  }
  h1 {
    margin: 0;
    font-size: 1.75rem;
    letter-spacing: -0.02em;
  }
  .lead {
    color: var(--label-2);
    max-width: 34ch;
  }
  pre {
    display: inline-block;
    margin: 0.5rem 0 2rem;
    padding: 0.5rem 0.75rem;
    border: 1px solid var(--separator);
    border-radius: 0.5rem;
    background: var(--surface);
    font-size: 0.875rem;
  }
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
    border-top: 1px solid var(--separator);
  }
  li {
    border-bottom: 1px solid var(--separator);
  }
  li button {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    width: 100%;
    padding: 0.625rem 0.5rem;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
    border-radius: 0.375rem;
    transition: background-color 150ms ease-out;
  }
  li button.active,
  li button:hover {
    background: var(--surface);
  }
  li button:focus-visible {
    outline: 2px solid var(--label-2);
    outline-offset: -2px;
  }
  li button[aria-pressed='true'] .name {
    font-weight: 600;
  }
  .dot {
    width: 0.5rem;
    height: 0.5rem;
    border-radius: 50%;
    flex: none;
  }
  .name {
    flex: 1;
  }
  .status {
    color: var(--label-2);
    font-size: 0.875rem;
  }
  .selected {
    color: var(--label-2);
    font-size: 0.875rem;
    min-height: 2.5em;
  }
  footer {
    margin-top: 3rem;
    color: var(--label-2);
    font-size: 0.8125rem;
    line-height: 1.6;
  }
  footer a {
    color: var(--label);
  }
  /* Narrow screens: globe on top, list below. */
  @media (max-width: 52rem) {
    main {
      --dock: 100%;
    }
    .dock {
      position: relative;
      translate: none;
    }
    .panel {
      margin-left: 0;
      padding-top: 0;
    }
  }
</style>
