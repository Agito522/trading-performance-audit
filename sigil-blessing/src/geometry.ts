import type { Point, StrokePoint } from './types'

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

export function smoothstep(edge0: number, edge1: number, value: number): number {
  const span = edge1 - edge0
  if (span === 0) return value >= edge1 ? 1 : 0
  const t = clamp((value - edge0) / span, 0, 1)
  return t * t * (3 - 2 * t)
}

export function easeIn(t: number): number {
  return t * t
}

export function dist(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

export function strokeLength(points: StrokePoint[]): number {
  let total = 0
  for (let i = 1; i < points.length; i++) {
    if (points[i].breakBefore) continue
    total += dist(points[i - 1], points[i])
  }
  return total
}

/** Fill gaps inside a single finger-down run. Breaks stay as gaps. */
export function densify(stroke: StrokePoint[], step: number): Point[] {
  if (stroke.length === 0) return []
  const spacing = Math.max(step, 0.001)
  const out: Point[] = []
  for (let i = 0; i < stroke.length; i++) {
    const point = stroke[i]
    if (i === 0 || point.breakBefore || out.length === 0) {
      out.push({ x: point.x, y: point.y })
      continue
    }
    const prev = out[out.length - 1]
    const distance = dist(prev, point)
    const steps = Math.max(1, Math.ceil(distance / spacing))
    for (let s = 1; s <= steps; s++) {
      const t = s / steps
      out.push({
        x: prev.x + (point.x - prev.x) * t,
        y: prev.y + (point.y - prev.y) * t
      })
    }
  }
  return out
}

function catmullRom(p0: Point, p1: Point, p2: Point, p3: Point, t: number): Point {
  const t2 = t * t
  const t3 = t2 * t
  return {
    x: 0.5 * (
      2 * p1.x +
      (-p0.x + p2.x) * t +
      (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
      (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3
    ),
    y: 0.5 * (
      2 * p1.y +
      (-p0.y + p2.y) * t +
      (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
      (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3
    )
  }
}

function smoothAnchors(anchors: Point[], closed: boolean, smoothing: number): Point[] {
  const count = anchors.length
  const segments = closed ? count : count - 1
  const perSegment = 10
  const out: Point[] = []
  for (let i = 0; i < segments; i++) {
    const i0 = closed ? (i - 1 + count) % count : Math.max(0, i - 1)
    const i1 = closed ? i % count : i
    const i2 = closed ? (i + 1) % count : i + 1
    const i3 = closed ? (i + 2) % count : Math.min(count - 1, i + 2)
    const p0 = anchors[i0]
    const p1 = anchors[i1]
    const p2 = anchors[i2]
    const p3 = anchors[i3]
    for (let s = 0; s < perSegment; s++) {
      const t = s / perSegment
      const curved = catmullRom(p0, p1, p2, p3, t)
      out.push({
        x: lerp(lerp(p1.x, p2.x, t), curved.x, smoothing),
        y: lerp(lerp(p1.y, p2.y, t), curved.y, smoothing)
      })
    }
  }
  if (!closed) out.push({ ...anchors[count - 1] })
  return out
}

export function resample(points: Point[], spacing: number): Point[] {
  if (points.length === 0) return []
  const step = Math.max(spacing, 0.001)
  const out: Point[] = [{ ...points[0] }]
  let anchor = points[0]
  let carried = 0
  for (let i = 1; i < points.length; i++) {
    let from = anchor
    const to = points[i]
    let remaining = dist(from, to)
    if (remaining < 1e-8) continue
    while (carried + remaining >= step) {
      const need = step - carried
      const t = need / remaining
      const next = {
        x: from.x + (to.x - from.x) * t,
        y: from.y + (to.y - from.y) * t
      }
      out.push(next)
      from = next
      remaining = dist(from, to)
      carried = 0
      if (out.length > 8000) return out
    }
    carried += remaining
    anchor = to
  }
  const last = points[points.length - 1]
  if (dist(out[out.length - 1], last) > step * 0.35) out.push({ ...last })
  return out
}

/**
 * Turn a short list of anchors into an evenly spaced guide.
 * Coordinates are normalized: 0,0 is the top-left of the board and 1,1 is the bottom-right.
 */
export function samplePath(anchors: Point[], closed: boolean, smoothing: number, spacing = 0.015): Point[] {
  if (anchors.length === 0) return []
  if (anchors.length === 1) return [{ ...anchors[0] }]
  const amount = clamp(smoothing, 0, 1)
  const polyline = amount < 0.08 || anchors.length < 3
    ? anchors.map((point) => ({ ...point }))
    : smoothAnchors(anchors, closed, amount)
  if (closed && polyline.length > 1) {
    const first = polyline[0]
    const end = polyline[polyline.length - 1]
    if (dist(first, end) > spacing * 0.25) polyline.push({ ...first })
  }
  return resample(polyline, spacing)
}

export function circleSamples(cx = 0.5, cy = 0.5, radius = 0.36, spacing = 0.012): Point[] {
  const count = Math.max(24, Math.ceil((Math.PI * 2 * radius) / spacing))
  const points: Point[] = []
  for (let i = 0; i < count; i++) {
    const angle = -Math.PI / 2 + (i / count) * Math.PI * 2
    points.push({
      x: cx + radius * Math.cos(angle),
      y: cy + radius * Math.sin(angle)
    })
  }
  return points
}

export function toPoints(anchors: [number, number][]): Point[] {
  return anchors.map(([x, y]) => ({ x, y }))
}

export function traceRuns(points: StrokePoint[]): Point[][] {
  const runs: Point[][] = []
  let current: Point[] = []
  for (const point of points) {
    if (point.breakBefore && current.length > 0) {
      runs.push(current)
      current = []
    }
    current.push({ x: point.x, y: point.y })
  }
  if (current.length > 0) runs.push(current)
  return runs
}
