<script lang="ts">
  import { onMount } from 'svelte'
  import { createGlobeZoom } from '../index.js'
  import type { GlobeView, GlobeZoom, GlobeZoomOptions } from '../index.js'

  type Props = GlobeZoomOptions & { class?: string; style?: string }

  let { class: className = '', style = '', ...options }: Props = $props()

  let el: HTMLDivElement | undefined = $state()
  let instance: GlobeZoom | null = null

  /** Plain copy of the props. Arrays are snapshotted deeply so in-place edits (push) are tracked. */
  function current(): GlobeZoomOptions {
    return {
      ...options,
      markers: options.markers && ($state.snapshot(options.markers) as GlobeZoomOptions['markers']),
      land: options.land && ($state.snapshot(options.land) as GlobeZoomOptions['land']),
    }
  }

  onMount(() => {
    if (!el) return
    instance = createGlobeZoom(el, current())
    return () => {
      instance?.destroy()
      instance = null
    }
  })

  // Any prop change: pass everything, the core diffs what actually changed.
  $effect(() => {
    const next = current()
    instance?.update(next)
  })

  /** Current view of the globe. */
  export function view(): GlobeView | undefined {
    return instance?.view()
  }
</script>

<div bind:this={el} class={className} {style}></div>
