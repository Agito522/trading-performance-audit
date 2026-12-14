import type { FlickOptions, FlickResult, FlickSample } from './types'

export const DEFAULT_FLICK: FlickOptions = {
  minDistance: 72,
  minVelocity: 0.45,
  maxAngleDeg: 40,
  windowMs: 220
}

/**
 * A cast is the last moment of the gesture, not the whole drag.
 * It must travel upward, far enough, and fast enough.
 * Distance is in CSS pixels. Velocity is pixels per millisecond.
 */
export function detectFlick(samples: FlickSample[], options: FlickOptions = DEFAULT_FLICK): FlickResult {
  const miss = (reason: FlickResult['reason'], extra: Partial<FlickResult> = {}): FlickResult => ({
    ok: false,
    distance: 0,
    velocity: 0,
    angleDeg: 180,
    reason,
    ...extra
  })

  if (samples.length < 2) return miss('empty')

  const end = samples[samples.length - 1]
  let startIndex = samples.length - 1
  for (let i = samples.length - 1; i >= 0; i--) {
    if (end.t - samples[i].t <= options.windowMs) startIndex = i
    else break
  }
  // A slow drag may leave only the last point inside the window. Step back one
  // sample so that drag is still measured, instead of looking like no movement.
  if (startIndex === samples.length - 1 && samples.length >= 2) startIndex -= 1
  const start = samples[startIndex]

  const dx = end.x - start.x
  const dy = end.y - start.y
  const dt = Math.max(1, end.t - start.t)
  const distance = Math.hypot(dx, dy)
  const velocity = distance / dt
  if (distance < 1) return miss('short', { distance, velocity })

  const upward = -dy / distance
  const angleDeg = Math.acos(Math.min(1, Math.max(-1, upward))) * (180 / Math.PI)
  const measured = { distance, velocity, angleDeg }

  if (distance < options.minDistance) return miss('short', measured)
  if (dy >= 0 || angleDeg > options.maxAngleDeg) return miss('direction', measured)
  if (velocity < options.minVelocity) return miss('slow', measured)
  return { ok: true, reason: 'ok', ...measured }
}
