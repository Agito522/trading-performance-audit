import { lerp, smoothstep, traceRuns } from './geometry'
import type { Point, StrokePoint } from './types'

export const SERIF = '"Oxanium", "PingFang TC", "Noto Sans TC", "Microsoft JhengHei", sans-serif'
export const SANS = '"Share Tech Mono", ui-monospace, "PingFang TC", "Noto Sans TC", monospace'

export const VIDEO_WIDTH = 720
export const VIDEO_HEIGHT = 1280
export const VIDEO_FPS = 30
export const VIDEO_SECONDS = 6.5

export interface CometState {
  y: number
  scale: number
  gap: number
  alpha: number
  text: number
}

/** y is normalized on the ritual square. Negative values fly out through the top. */
export function cometState(t: number): CometState {
  const travel = t * t * smoothstep(0.18, 0.92, t)
  return {
    y: lerp(0.5, -0.62, travel),
    scale: lerp(1, 0.34, travel),
    gap: smoothstep(0.12, 0.42, t),
    alpha: 1 - smoothstep(0.9, 1, t) * 0.25,
    text: smoothstep(0.68, 0.9, t)
  }
}

export function reducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function mulberry32(seed: number): () => number {
  let value = seed >>> 0
  return () => {
    value += 0x6d2b79f5
    let next = value
    next = Math.imul(next ^ (next >>> 15), next | 1)
    next ^= next + Math.imul(next ^ (next >>> 7), next | 61)
    return ((next ^ (next >>> 14)) >>> 0) / 4294967296
  }
}

export function strokeSamples(
  ctx: CanvasRenderingContext2D,
  samples: Point[],
  map: (point: Point) => [number, number],
  closed = false
): void {
  if (samples.length < 2) return
  ctx.beginPath()
  const [x0, y0] = map(samples[0])
  ctx.moveTo(x0, y0)
  for (let i = 1; i < samples.length; i++) {
    const [x, y] = map(samples[i])
    ctx.lineTo(x, y)
  }
  if (closed) ctx.closePath()
  ctx.stroke()
}

export function drawVelvet(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  ctx.fillStyle = 'rgba(4, 10, 16, 0.45)'
  ctx.fillRect(0, 0, width, height)
  const glow = ctx.createRadialGradient(width * 0.5, height * 0.46, width * 0.04, width * 0.5, height * 0.5, width * 0.72)
  glow.addColorStop(0, 'rgba(57, 240, 224, 0.16)')
  glow.addColorStop(0.42, 'rgba(255, 62, 200, 0.06)')
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, width, height)
  ctx.save()
  ctx.globalAlpha = 0.07
  ctx.strokeStyle = '#39f0e0'
  ctx.lineWidth = 1
  const step = width / 10
  for (let x = step; x < width; x += step) {
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x, height)
    ctx.stroke()
  }
  for (let y = step; y < height; y += step) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(width, y)
    ctx.stroke()
  }
  ctx.restore()
}

/** Thin rings, traces, and nodes around the plate. The guide stays inside this frame. */
export function drawCircuitFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  now: number
): void {
  const calm = reducedMotion()
  const cx = width / 2
  const cy = height / 2
  ctx.save()
  ctx.lineCap = 'round'
  for (const radius of [0.305, 0.418, 0.458]) {
    ctx.beginPath()
    ctx.strokeStyle = radius === 0.418 ? 'rgba(255, 62, 200, 0.35)' : 'rgba(57, 240, 224, 0.32)'
    ctx.lineWidth = 1
    ctx.arc(cx, cy, width * radius, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.lineWidth = 1.4
  ctx.strokeStyle = 'rgba(122, 246, 255, 0.55)'
  for (let i = 0; i < 8; i++) {
    const start = -Math.PI / 2 + i * (Math.PI / 4) + 0.18
    ctx.beginPath()
    ctx.arc(cx, cy, width * 0.478, start, start + 0.38)
    ctx.stroke()
  }
  for (let i = 0; i < 8; i++) {
    const angle = -Math.PI / 2 + (i / 8) * Math.PI * 2
    const inner = width * 0.36
    const outer = width * (i % 2 === 0 ? 0.47 : 0.43)
    ctx.beginPath()
    ctx.strokeStyle = 'rgba(57, 240, 224, 0.38)'
    ctx.lineWidth = 1
    ctx.moveTo(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner)
    ctx.lineTo(cx + Math.cos(angle) * outer, cy + Math.sin(angle) * outer)
    ctx.stroke()
    const wave = calm ? 0.75 : 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(now / 380 + i * 0.8))
    ctx.beginPath()
    ctx.globalAlpha = wave
    ctx.fillStyle = i % 2 === 0 ? '#39f0e0' : '#ff3ec8'
    ctx.arc(cx + Math.cos(angle) * outer, cy + Math.sin(angle) * outer, Math.max(1.6, width * 0.007), 0, Math.PI * 2)
    ctx.fill()
    ctx.globalAlpha = 1
  }
  ctx.restore()
}

export function drawMetalRing(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  lineWidth: number
): void {
  ctx.save()
  const sheen = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius)
  sheen.addColorStop(0, '#f4fffd')
  sheen.addColorStop(0.28, '#7af6ff')
  sheen.addColorStop(0.62, '#146e72')
  sheen.addColorStop(1, '#ff7ad6')
  ctx.beginPath()
  ctx.strokeStyle = sheen
  ctx.lineWidth = lineWidth
  ctx.shadowColor = '#39f0e0'
  ctx.shadowBlur = reducedMotion() ? 4 : 14
  ctx.arc(cx, cy, radius, 0, Math.PI * 2)
  ctx.stroke()
  ctx.restore()
}

/** Soft energy ring outside a finished sigil. Still when motion is reduced. */
export function drawAuraRing(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  now: number,
  color: string
): void {
  const calm = reducedMotion()
  const rings = calm ? 1 : 3
  ctx.save()
  for (let i = 0; i < rings; i++) {
    const wave = calm ? 0.5 : 0.5 + 0.5 * Math.sin(now / 480 + i * 0.9)
    const spread = 1.02 + i * 0.045 + (calm ? 0 : wave * 0.018)
    ctx.beginPath()
    ctx.strokeStyle = i === 1 ? '#ff3ec8' : color
    ctx.globalAlpha = (calm ? 0.38 : 0.16 + wave * 0.28) * (1 - i * 0.22)
    ctx.lineWidth = Math.max(1.5, radius * (0.03 - i * 0.006))
    ctx.shadowColor = color
    ctx.shadowBlur = calm ? 3 : 14
    ctx.arc(cx, cy, radius * spread, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.restore()
}

export function drawOpeningCircle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  gap: number,
  color: string,
  lineWidth: number
): void {
  const open = Math.min(0.92, Math.max(0, gap)) * Math.PI * 0.9
  ctx.save()
  ctx.beginPath()
  ctx.strokeStyle = color
  ctx.lineWidth = lineWidth
  ctx.lineCap = 'round'
  ctx.shadowColor = color
  ctx.shadowBlur = lineWidth * 4
  ctx.arc(cx, cy, radius, -Math.PI / 2 + open, -Math.PI / 2 + Math.PI * 2 - open)
  ctx.stroke()
  ctx.restore()
}

export function drawQuarters(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  radius: number
): void {
  ctx.save()
  for (const angle of [-Math.PI / 2, 0, Math.PI / 2, Math.PI]) {
    ctx.beginPath()
    ctx.fillStyle = angle === 0 || angle === Math.PI ? '#ff3ec8' : '#39f0e0'
    ctx.globalAlpha = 0.9
    ctx.arc(
      width * (0.5 + Math.cos(angle) * radius),
      height * (0.5 + Math.sin(angle) * radius),
      Math.max(2, width * 0.012),
      0,
      Math.PI * 2
    )
    ctx.fill()
  }
  ctx.restore()
}

function coveredRuns(mask: boolean[], closed: boolean): number[][] {
  const runs: number[][] = []
  let current: number[] = []
  mask.forEach((on, index) => {
    if (on) current.push(index)
    else if (current.length) {
      runs.push(current)
      current = []
    }
  })
  if (current.length) runs.push(current)
  if (closed && runs.length >= 2 && mask[0] && mask[mask.length - 1] && runs[0][0] === 0) {
    const last = runs[runs.length - 1]
    runs[0] = [...last, ...runs[0]]
    runs.pop()
  }
  return runs
}

export function drawGuide(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  samples: Point[],
  color: string,
  alpha: number,
  closed = false
): void {
  if (samples.length < 2) return
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = color
  ctx.globalAlpha = alpha
  ctx.lineWidth = Math.max(2, width * 0.012)
  ctx.shadowColor = color
  ctx.shadowBlur = width * 0.025
  strokeSamples(ctx, samples, (point) => [point.x * width, point.y * height], closed)
  ctx.restore()
}

export function drawCovered(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  samples: Point[],
  mask: boolean[],
  color: string,
  score: number,
  closed = false
): void {
  if (!mask.some(Boolean)) return
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = color
  const calm = reducedMotion()
  ctx.globalAlpha = 0.5 + score * 0.5
  ctx.lineWidth = Math.max(3, width * (0.014 + score * 0.014))
  ctx.shadowColor = color
  ctx.shadowBlur = calm ? width * 0.012 : width * (0.028 + score * 0.07)
  const map = (point: Point): [number, number] => [point.x * width, point.y * height]
  if (closed && mask.every(Boolean)) {
    strokeSamples(ctx, samples, map, true)
  } else {
    for (const run of coveredRuns(mask, closed)) {
      const path = run.map((index) => samples[index]).filter((point): point is Point => Boolean(point))
      strokeSamples(ctx, path, map, false)
    }
  }
  ctx.restore()
}

export function drawInk(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  stroke: StrokePoint[],
  color: string,
  score: number
): void {
  const runs = traceRuns(stroke)
  if (runs.length === 0) return
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = color
  ctx.fillStyle = color
  const calm = reducedMotion()
  ctx.globalAlpha = 0.82 + score * 0.18
  ctx.lineWidth = Math.max(2.5, width * (0.012 + score * 0.01))
  ctx.shadowColor = color
  ctx.shadowBlur = calm ? 4 : width * (0.01 + score * 0.016)
  const map = (point: Point): [number, number] => [point.x * width, point.y * height]
  for (const run of runs) {
    if (run.length === 1) {
      ctx.beginPath()
      ctx.arc(run[0].x * width, run[0].y * height, ctx.lineWidth * 0.55, 0, Math.PI * 2)
      ctx.fill()
      continue
    }
    strokeSamples(ctx, run, map)
  }
  ctx.shadowBlur = 0
  ctx.globalAlpha = 0.42 + score * 0.28
  ctx.strokeStyle = '#f7ffff'
  ctx.lineWidth = Math.max(1.2, width * 0.0045)
  for (const run of runs) {
    if (run.length < 2) continue
    strokeSamples(ctx, run, map)
  }
  ctx.restore()
}

/** Neon bloom, chromatic fringe, and a lamp at the fingertip. Visual only. */
export function drawFingerLight(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  stroke: StrokePoint[],
  color: string,
  glow: string,
  score: number,
  now: number,
  intense = false,
  layer: 'glow' | 'tip' = 'glow'
): void {
  const runs = traceRuns(stroke)
  if (runs.length === 0) return
  const calm = reducedMotion()
  const boost = intense ? 1.2 : 1
  const map = (point: Point): [number, number] => [point.x * width, point.y * height]
  const fringe = (calm ? 0.0022 : 0.004) * width

  if (layer === 'glow') {
    ctx.save()
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = glow
    ctx.globalAlpha = (calm ? 0.16 : 0.24) + score * 0.22
    ctx.lineWidth = Math.max(7, width * (0.026 + score * 0.018) * boost)
    ctx.shadowColor = glow
    ctx.shadowBlur = calm ? width * 0.01 : width * (0.03 + score * 0.035) * boost
    for (const run of runs) {
      if (run.length < 2) continue
      strokeSamples(ctx, run, map)
    }

    ctx.shadowBlur = 0
    ctx.lineWidth = Math.max(1.2, width * 0.006)
    ctx.globalAlpha = calm ? 0.18 : 0.32 + score * 0.12
    ctx.strokeStyle = '#ff3ec8'
    ctx.save()
    ctx.translate(fringe, 0)
    for (const run of runs) {
      if (run.length < 2) continue
      strokeSamples(ctx, run, map)
    }
    ctx.restore()
    ctx.strokeStyle = '#7af6ff'
    ctx.save()
    ctx.translate(-fringe, fringe * 0.3)
    for (const run of runs) {
      if (run.length < 2) continue
      strokeSamples(ctx, run, map)
    }
    ctx.restore()
    ctx.restore()
    return
  }

  const lastRun = runs[runs.length - 1]
  drawChargeNodes(ctx, lastRun, width, height, glow, now, calm, intense)
  drawSparkTicks(ctx, lastRun, width, height, glow, now, calm, intense)
  const tip = lastRun[lastRun.length - 1]
  const pulse = calm ? 1 : 0.82 + Math.sin(now / 110) * 0.18
  const radius = Math.max(3, width * (0.01 + score * 0.008) * boost)
  const lamp = Math.min(width * (intense ? 0.055 : 0.042), radius * 2.6)
  ctx.save()
  const bloom = ctx.createRadialGradient(tip.x * width, tip.y * height, 0, tip.x * width, tip.y * height, lamp)
  bloom.addColorStop(0, 'rgba(247, 255, 255, 0.95)')
  bloom.addColorStop(0.28, color)
  bloom.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.globalAlpha = calm ? 0.72 : 0.55 + pulse * 0.4
  ctx.fillStyle = bloom
  ctx.beginPath()
  ctx.arc(tip.x * width, tip.y * height, lamp, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

function drawChargeNodes(
  ctx: CanvasRenderingContext2D,
  run: Point[],
  width: number,
  height: number,
  glow: string,
  now: number,
  calm: boolean,
  intense: boolean
): void {
  if (run.length < 2) return
  const gap = calm ? 0.07 : 0.048
  ctx.save()
  let previous: Point | null = null
  let placed = 0
  for (const point of run) {
    if (previous && Math.hypot(point.x - previous.x, point.y - previous.y) < gap) continue
    previous = point
    placed += 1
    const wave = calm ? 0.7 : 0.45 + 0.55 * Math.abs(Math.sin(now / 150 + placed * 0.8))
    ctx.beginPath()
    ctx.globalAlpha = 0.45 + wave * 0.4
    ctx.fillStyle = '#f4ffff'
    ctx.shadowColor = glow
    ctx.shadowBlur = calm ? 0 : 6
    ctx.arc(
      point.x * width,
      point.y * height,
      Math.max(1.3, width * (intense ? 0.0065 : 0.005) * (0.75 + wave * 0.35)),
      0,
      Math.PI * 2
    )
    ctx.fill()
  }
  if (!calm && run.length > 4) {
    const index = Math.floor((now / 36) % run.length)
    const point = run[index]
    ctx.shadowBlur = 10
    ctx.globalAlpha = 0.9
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.arc(point.x * width, point.y * height, Math.max(2, width * 0.008), 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

function drawSparkTicks(
  ctx: CanvasRenderingContext2D,
  run: Point[],
  width: number,
  height: number,
  glow: string,
  now: number,
  calm: boolean,
  intense: boolean
): void {
  if (run.length < 2) return
  const span = calm ? 6 : intense ? 16 : 10
  const step = calm ? 3 : 2
  const start = Math.max(1, run.length - span)
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineWidth = 1.25
  for (let i = start; i < run.length; i += step) {
    const prev = run[i - 1]
    const point = run[i]
    const dx = point.x - prev.x
    const dy = point.y - prev.y
    const len = Math.hypot(dx, dy) || 1
    const nx = -dy / len
    const ny = dx / len
    const flicker = calm ? 0.65 : 0.4 + 0.6 * Math.abs(Math.sin(now / 80 + i * 0.7))
    const reach = width * (0.01 + (i % 3) * 0.005) * flicker * (intense ? 1.15 : 1)
    ctx.globalAlpha = 0.28 + flicker * 0.45
    ctx.strokeStyle = i % 2 === 0 ? glow : '#ffb020'
    ctx.beginPath()
    ctx.moveTo(point.x * width - nx * reach, point.y * height - ny * reach)
    ctx.lineTo(point.x * width + nx * reach, point.y * height + ny * reach)
    ctx.stroke()
  }
  ctx.restore()
}

export function drawIntention(ctx: CanvasRenderingContext2D, width: number, height: number, now: number): void {
  ctx.clearRect(0, 0, width, height)
  drawVelvet(ctx, width, height)
  const pulse = reducedMotion() ? 0.45 : 0.35 + Math.sin(now / 700) * 0.1
  drawOpeningCircle(ctx, width / 2, height / 2, width * 0.28, 0, '#39f0e0', 2)
  ctx.save()
  ctx.globalAlpha = pulse
  ctx.fillStyle = '#ff3ec8'
  ctx.shadowColor = '#ff3ec8'
  ctx.shadowBlur = reducedMotion() ? 6 : 16
  ctx.beginPath()
  ctx.arc(width / 2, height / 2, Math.max(3, width * 0.015), 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

export function drawPurify(ctx: CanvasRenderingContext2D, width: number, height: number, elapsed: number): void {
  ctx.clearRect(0, 0, width, height)
  drawVelvet(ctx, width, height)
  const progress = Math.max(0, Math.min(1, elapsed / 3000))
  const cx = width * 0.5
  const base = height * 0.74
  ctx.save()
  ctx.fillStyle = '#39f0e0'
  ctx.shadowColor = '#39f0e0'
  ctx.shadowBlur = 12
  ctx.beginPath()
  ctx.arc(cx, base, Math.max(3, width * 0.018), 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  const wisps = reducedMotion() ? 6 : 16
  for (let i = 0; i < wisps; i++) {
    const rise = reducedMotion() ? 0.25 + (i % 5) * 0.12 : ((progress * 1.35 + i * 0.07) % 1)
    const x = cx + Math.sin(i * 2.2) * width * 0.09 * rise
    const y = base - rise * height * 0.52
    ctx.save()
    ctx.globalAlpha = (1 - rise) * 0.38
    ctx.fillStyle = i % 2 === 0 ? '#d7fff8' : '#ff8adf'
    ctx.beginPath()
    ctx.ellipse(x, y, width * 0.018 * (1 + rise), height * 0.034 * (1 + rise), 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  const breath = reducedMotion() ? 0.45 : (progress * 3) % 1
  ctx.save()
  ctx.globalAlpha = reducedMotion() ? 0.35 : 0.4 * (1 - breath)
  ctx.strokeStyle = '#39f0e0'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(width / 2, height / 2, width * (0.08 + breath * 0.26), 0, Math.PI * 2)
  ctx.stroke()
  ctx.restore()
}

interface Ember {
  x: number
  y: number
  life: number
  vy: number
  vx: number
  tint: string
  r: number
}

const SPARK_TINTS = ['#39f0e0', '#ff3ec8', '#ffb020', '#f4fbff']
const embers: Ember[] = []

export function spawnEmber(x: number, y: number): void {
  const calm = reducedMotion()
  const cap = calm ? 16 : 56
  while (embers.length > cap) embers.shift()
  const tint = SPARK_TINTS[Math.floor(Math.random() * SPARK_TINTS.length)] ?? '#39f0e0'
  embers.push({
    x: x + (Math.random() - 0.5) * 0.01,
    y: y + (Math.random() - 0.5) * 0.01,
    life: calm ? 0.5 : 1,
    vy: calm ? 0 : -0.00035 - Math.random() * 0.002,
    vx: calm ? 0 : (Math.random() - 0.5) * 0.0032,
    tint,
    r: calm ? 0.005 : 0.004 + Math.random() * 0.01
  })
  if (!calm && Math.random() < 0.4) {
    embers.push({
      x,
      y,
      life: 0.65,
      vy: -0.0008 - Math.random() * 0.0024,
      vx: (Math.random() - 0.5) * 0.005,
      tint: '#ffffff',
      r: 0.003
    })
  }
}

export function clearEmbers(): void {
  embers.length = 0
}

export function drawEmbers(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  const calm = reducedMotion()
  for (let i = embers.length - 1; i >= 0; i--) {
    const ember = embers[i]
    ember.life -= calm ? 0.06 : 0.03
    if (!calm) {
      ember.y += ember.vy
      ember.x += ember.vx
    }
    if (ember.life <= 0) {
      embers.splice(i, 1)
      continue
    }
    ctx.save()
    ctx.globalAlpha = ember.life * 0.85
    ctx.fillStyle = ember.tint
    ctx.shadowColor = ember.tint
    ctx.shadowBlur = calm ? 0 : 8
    ctx.beginPath()
    ctx.arc(ember.x * width, ember.y * height, Math.max(1.2, width * ember.r * ember.life), 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
}

export interface LiveCast {
  sigil: Point[]
  color: string
  glow: string
  score: number
}

function sigilMap(originX: number, originY: number, side: number, scale: number) {
  return (point: Point): [number, number] => [
    originX + (point.x - 0.5) * side * scale,
    originY + (point.y - 0.5) * side * scale
  ]
}

export function drawCastBoard(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number | null,
  live: LiveCast,
  now: number
): void {
  ctx.clearRect(0, 0, width, height)
  drawVelvet(ctx, width, height)
  drawCircuitFrame(ctx, width, height, now)
  const cx = width / 2
  const hover = time === null && !reducedMotion() ? Math.sin(now / 700) * width * 0.008 : 0
  const motion = time === null ? { ...cometState(0), y: 0.5 } : cometState(time)
  const cy = height * motion.y + hover
  drawMetalRing(ctx, cx, height / 2, width * 0.36, Math.max(2.5, width * 0.014))
  drawOpeningCircle(ctx, cx, height / 2, width * 0.36, motion.gap, '#39f0e0', Math.max(2, width * 0.01))
  if (time === null || time < 0.4) {
    ctx.save()
    ctx.globalAlpha = time === null ? 1 : 1 - time / 0.4
    drawAuraRing(ctx, cx, height / 2, width * 0.4, now, live.glow)
    ctx.restore()
  }
  drawSigilAt(ctx, live, cx, cy, width * 0.92, motion.scale, motion.alpha)
  if (time !== null) {
    drawCometEmbers(ctx, live.glow, time, (at) => {
      const past = cometState(at)
      return { x: cx, y: height * past.y }
    })
  }
}

function drawSigilAt(
  ctx: CanvasRenderingContext2D,
  live: LiveCast,
  originX: number,
  originY: number,
  side: number,
  scale: number,
  alpha: number
): void {
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = live.color
  ctx.lineWidth = Math.max(2, side * (0.012 + live.score * 0.012) * scale)
  ctx.shadowColor = live.glow
  ctx.shadowBlur = side * (0.02 + live.score * 0.06)
  strokeSamples(ctx, live.sigil, sigilMap(originX, originY, side, scale))
  ctx.restore()
}

function drawCometEmbers(
  ctx: CanvasRenderingContext2D,
  glow: string,
  time: number,
  locate: (time: number) => { x: number; y: number }
): void {
  for (let i = 0; i < 14; i++) {
    const rand = mulberry32(1000 + i)
    const lag = 0.02 + rand() * 0.12
    const at = Math.max(0, time - lag)
    const past = cometState(at)
    const head = locate(at)
    const spread = (rand() - 0.5) * 36
    ctx.save()
    ctx.globalAlpha = 0.4 * (1 - lag) * past.alpha
    ctx.fillStyle = i % 2 === 0 ? glow : '#ffb020'
    ctx.beginPath()
    ctx.arc(head.x + spread, head.y + (rand() - 0.2) * 18, 2 + rand() * 3.2, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
}

export interface VideoCast {
  sigil: Point[]
  color: string
  glow: string
  score: number
  title: string
  forLine: string
  blessing: string
  disclaimer: string
}

export function drawVideoFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
  cast: VideoCast
): void {
  ctx.fillStyle = '#05070c'
  ctx.fillRect(0, 0, width, height)
  const wash = ctx.createRadialGradient(width * 0.5, height * 0.42, 40, width * 0.5, height * 0.45, width)
  wash.addColorStop(0, 'rgba(57, 240, 224, 0.22)')
  wash.addColorStop(0.45, 'rgba(255, 62, 200, 0.08)')
  wash.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = wash
  ctx.fillRect(0, 0, width, height)

  const rand = mulberry32(42)
  for (let i = 0; i < 36; i++) {
    const x = rand() * width
    const y = rand() * height * 0.92
    ctx.globalAlpha = 0.15 + rand() * 0.35
    ctx.fillStyle = i % 3 === 0 ? '#ffb020' : i % 3 === 1 ? '#39f0e0' : '#ff3ec8'
    ctx.fillRect(x, y, 1.5, 1.5)
  }
  ctx.globalAlpha = 1

  const side = width * 0.86
  const originX = width / 2
  const originY = height * 0.2 + side * 0.5
  const motion = cometState(time)
  const headY = originY + (motion.y - 0.5) * side

  drawOpeningCircle(ctx, originX, originY, side * 0.36, motion.gap, '#39f0e0', 8)
  for (let i = 5; i >= 1; i--) {
    const past = cometState(Math.max(0, time - i * 0.018))
    const y = originY + (past.y - 0.5) * side
    ctx.save()
    ctx.globalAlpha = 0.12 * (1 - i / 6)
    ctx.lineCap = 'round'
    ctx.strokeStyle = cast.glow
    ctx.lineWidth = 10
    strokeSamples(ctx, cast.sigil, sigilMap(originX, y, side, past.scale))
    ctx.restore()
  }
  drawSigilAt(ctx, cast, originX, headY, side, motion.scale, motion.alpha)
  drawCometEmbers(ctx, cast.glow, time, (at) => {
    const past = cometState(at)
    return { x: originX, y: originY + (past.y - 0.5) * side }
  })

  if (motion.text <= 0) return
  ctx.save()
  ctx.globalAlpha = motion.text
  ctx.fillStyle = '#39f0e0'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `600 28px ${SERIF}`
  ctx.fillText(cast.title, width / 2, 92)

  ctx.fillStyle = '#e9fbff'
  const nameSize = fitSize(ctx, cast.forLine, width - 120, 54, SERIF)
  ctx.font = `560 ${nameSize}px ${SERIF}`
  ctx.fillText(cast.forLine, width / 2, height * 0.72)

  ctx.fillStyle = '#ffd27a'
  ctx.font = `500 36px ${SERIF}`
  const blessingLines = cast.blessing ? wrapText(ctx, cast.blessing, width - 140) : []
  blessingLines.forEach((line, index) => {
    ctx.fillText(line, width / 2, height * 0.78 + index * 48)
  })

  ctx.fillStyle = '#ffb020'
  ctx.font = `400 24px ${SANS}`
  const noteLines = wrapText(ctx, cast.disclaimer, width - 140)
  noteLines.forEach((line, index) => {
    ctx.fillText(line, width / 2, height - 120 + index * 34)
  })
  ctx.restore()
}

function fitSize(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  start: number,
  family: string
): number {
  let size = start
  do {
    ctx.font = `560 ${size}px ${family}`
    if (ctx.measureText(text).width <= maxWidth) return size
    size -= 2
  } while (size > 24)
  return size
}

export function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = []
  const units = /\s/.test(text) ? text.split(/\s+/) : Array.from(text)
  const joiner = /\s/.test(text) ? ' ' : ''
  let current = ''
  for (const unit of units) {
    const next = current ? current + joiner + unit : unit
    if (current && ctx.measureText(next).width > maxWidth) {
      lines.push(current)
      current = unit
    } else {
      current = next
    }
  }
  if (current) lines.push(current)
  return lines
}

interface Mote {
  x: number
  y: number
  r: number
  speed: number
  alpha: number
  tint: string
}

let motes: Mote[] = []
let moteWidth = 0
let moteHeight = 0

function seedMotes(width: number, height: number): void {
  const rand = mulberry32(7)
  motes = Array.from({ length: 42 }, () => ({
    x: rand() * width,
    y: rand() * height,
    r: 0.6 + rand() * 1.8,
    speed: 4 + rand() * 14,
    alpha: 0.12 + rand() * 0.35,
    tint: rand() > 0.66 ? '#39f0e0' : rand() > 0.33 ? '#ffb020' : '#ff3ec8'
  }))
  moteWidth = width
  moteHeight = height
}

export function drawMotes(ctx: CanvasRenderingContext2D, width: number, height: number, now: number): void {
  if (width !== moteWidth || height !== moteHeight) seedMotes(width, height)
  ctx.clearRect(0, 0, width, height)
  const drift = reducedMotion() ? 0 : now / 1000
  for (const mote of motes) {
    const y = ((mote.y - drift * mote.speed) % height + height) % height
    ctx.globalAlpha = mote.alpha
    ctx.fillStyle = mote.tint
    ctx.beginPath()
    ctx.arc(mote.x, y, mote.r, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.globalAlpha = 1
}
