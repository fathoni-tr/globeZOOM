import { forwardRef, useEffect, useImperativeHandle, useRef, type CSSProperties } from 'react'
import { createGlobeZoom } from '../index'
import type { GlobeView, GlobeZoom as GlobeZoomInstance, GlobeZoomOptions } from '../index'

export type GlobeZoomProps = GlobeZoomOptions & { className?: string; style?: CSSProperties }

export interface GlobeZoomHandle {
  /** Current view of the globe. */
  view(): GlobeView | undefined
}

export const GlobeZoom = forwardRef<GlobeZoomHandle, GlobeZoomProps>(function GlobeZoom(
  { className, style, ...options },
  ref,
) {
  const el = useRef<HTMLDivElement>(null)
  const instance = useRef<GlobeZoomInstance | null>(null)
  const latest = useRef(options)
  latest.current = options

  useEffect(() => {
    if (!el.current) return
    instance.current = createGlobeZoom(el.current, latest.current)
    return () => {
      instance.current?.destroy()
      instance.current = null
    }
  }, [])

  // Every render: the core diffs markers / focus / colors and ignores what did not change.
  useEffect(() => {
    instance.current?.update(options)
  })

  useImperativeHandle(ref, () => ({ view: () => instance.current?.view() }), [])

  return <div ref={el} className={className} style={style} />
})

export * from '../index'
