/** RGB color with channels in 0..1 (cobe / WebGL convention). */
export type RGB = [number, number, number]

/** `"#32d74b"` / `"#fff"` / `"rgb(50 215 75)"` → `[0.196, 0.843, 0.294]`; unknown → `null`. */
export function parseColor(value: string): RGB | null {
  const v = value.trim()
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(v)
  if (hex) {
    const h = hex[1].length === 3 ? [...hex[1]].map((c) => c + c).join('') : hex[1]
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as RGB
  }
  const rgb = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(v)
  if (rgb) return [rgb[1], rgb[2], rgb[3]].map((n) => Number(n) / 255) as RGB
  return null
}

/** Accepts either an `RGB` tuple or a CSS color string (hex / rgb()). */
export type ColorInput = RGB | string

export function toRgb(value: ColorInput | undefined, fallback: RGB): RGB {
  if (!value) return fallback
  if (typeof value === 'string') return parseColor(value) ?? fallback
  return value
}

/** `[1, 0.5, 0]` → `"rgb(255 128 0)"` (for MapLibre / CSS). */
export function toCss([r, g, b]: RGB): string {
  return `rgb(${Math.round(r * 255)} ${Math.round(g * 255)} ${Math.round(b * 255)})`
}
