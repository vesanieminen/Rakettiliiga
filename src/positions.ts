export type Rect = { left: number; top: number; w: number; h: number }
export function splitRects(n: number, w: number, h: number): Rect[] {
  const full = { left: 0, top: 0, w, h }
  if (n <= 1) return [full]
  const x = Math.floor(w / 2),
    y = Math.floor(h / 2)
  const horizontal = [
    { ...full, h: y },
    { ...full, top: y, h: h - y },
  ]
  if (n === 2)
    return w / h > 2.25
      ? [
          { ...full, w: x },
          { ...full, left: x, w: w - x },
        ]
      : horizontal
  const bottom = [
    { left: 0, top: y, w: x, h: h - y },
    { left: x, top: y, w: w - x, h: h - y },
  ]
  if (n === 3) return [horizontal[0], ...bottom]
  return [{ left: 0, top: 0, w: x, h: y }, { left: x, top: 0, w: w - x, h: y }, ...bottom]
}
