import type { Component } from 'svelte'
import type { GlobeView, GlobeZoomOptions } from '../index.js'

export type GlobeZoomProps = GlobeZoomOptions & { class?: string; style?: string }

export declare const GlobeZoom: Component<
  GlobeZoomProps,
  { view(): GlobeView | undefined }
>

export * from '../index.js'
