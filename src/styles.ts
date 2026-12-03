// Minimal stylesheet injected once per document. Theme it with CSS custom properties on the
// container (or any ancestor): --gz-surface, --gz-label, --gz-label-2, --gz-separator, --gz-font.

const CSS = `
.gz-root{position:relative;width:100%;aspect-ratio:1/1;-webkit-user-select:none;user-select:none;font:500 12px/1.4 var(--gz-font,ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif)}
.gz-dark{--_gz-s:var(--gz-surface,#1c1c1e);--_gz-l:var(--gz-label,#f5f5f7);--_gz-l2:var(--gz-label-2,#98989d);--_gz-sep:var(--gz-separator,#38383a)}
.gz-light{--_gz-s:var(--gz-surface,#ffffff);--_gz-l:var(--gz-label,#1d1d1f);--_gz-l2:var(--gz-label-2,#6e6e73);--_gz-sep:var(--gz-separator,#d2d2d7)}
.gz-masked{-webkit-mask-image:radial-gradient(closest-side,#000 82%,transparent 100%);mask-image:radial-gradient(closest-side,#000 82%,transparent 100%)}
.gz-drag{cursor:grab;touch-action:none}
.gz-drag:active{cursor:grabbing}
.gz-pan{touch-action:pan-y}
.gz-canvas{display:block;width:100%;height:100%;contain:layout paint size;opacity:0;transition:opacity .6s ease-out}
.gz-canvas.gz-shown{opacity:1}
.gz-marker{position:absolute;top:0;left:0;width:24px;height:24px;margin:-12px 0 0 -12px;padding:0;border:0;border-radius:50%;background:none;color:inherit;font:inherit;cursor:pointer;visibility:hidden}
.gz-marker::before{content:"";position:absolute;inset:4px;border-radius:50%;pointer-events:none}
.gz-marker:hover::before{box-shadow:0 0 0 1px var(--_gz-l)}
.gz-marker.gz-focus::before{box-shadow:0 0 0 2px var(--_gz-l)}
.gz-tip{position:absolute;bottom:100%;left:50%;margin-bottom:4px;transform:translateX(-50%);padding:2px 8px;border:1px solid var(--_gz-sep);border-radius:6px;background:var(--_gz-s);color:var(--_gz-l);white-space:nowrap;box-shadow:0 8px 24px rgb(0 0 0/.25);pointer-events:none}
.gz-marker .gz-tip{opacity:0;transition:opacity .15s}
.gz-marker:hover .gz-tip,.gz-marker.gz-focus .gz-tip{opacity:1}
.gz-sub{color:var(--_gz-l2)}
.gz-lens{position:absolute;inset:0;pointer-events:none;opacity:0;transition:opacity .25s ease-out}
.gz-lens.gz-shown{opacity:1}
.gz-lens-map{width:100%;height:100%}
.gz-lens .maplibregl-map{overflow:hidden;position:relative}
.gz-lens .maplibregl-canvas{position:absolute;left:0;top:0}
.gz-lens .gz-tip{top:50%;bottom:auto;margin:0;transform:translate(-50%,calc(-100% - 14px))}
.gz-attrib{position:absolute;bottom:22%;left:50%;transform:translateX(-50%);margin:0;font-size:10px;color:var(--_gz-l2);white-space:nowrap}
.gz-lens.gz-shown .gz-attrib{pointer-events:auto}
.gz-attrib a{color:inherit;text-decoration:none}
.gz-attrib a:hover{text-decoration:underline}
@media (prefers-reduced-motion:reduce){.gz-canvas{transition-duration:.1s}}
`

const ID = 'globe-zoom-style'

export function injectStyles(): void {
  if (typeof document === 'undefined' || document.getElementById(ID)) return
  const style = document.createElement('style')
  style.id = ID
  style.textContent = CSS
  document.head.appendChild(style)
}
