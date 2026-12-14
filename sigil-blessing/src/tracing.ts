import { clamp, densify, dist, strokeLength } from './geometry'
import type { Point, StrokePoint, TraceScore } from './types'

/** Share of the guide that counts as a finished trace. Below this, the mark is still accepted. */
export const COMPLETE_COVERAGE = 0.68

/**
 * Wider band for easier sigils. Even the narrowest band stays about a fingertip wide
 * on a phone-sized board, so the ritual never becomes a precision test.
 */
export function toleranceFor(difficulty: number): number {
  const clamped = clamp(difficulty, 0, 1)
  return 0.115 - clamped * 0.04
}

export function qualityKey(score: number): 'qualityRadiant' | 'qualitySteady' | 'qualityGentle' {
  if (score >= 0.82) return 'qualityRadiant'
  if (score >= 0.62) return 'qualitySteady'
  return 'qualityGentle'
}

/**
 * Forgiving trace score.
 * Coverage: fraction of guide samples that came within the tolerance band of the finger.
 * Proximity: how close the finger stayed, averaged over the stroke. Points far outside
 * the band lower the glow but never reject the ritual.
 * Score mixes the two. Complete is coverage only, so a careful trace finishes
 * even if the finger wobbles inside the band.
 */
export function scoreTrace(guide: Point[], stroke: StrokePoint[], tolerance: number): TraceScore {
  const empty: TraceScore = { coverage: 0, proximity: 0, score: 0, complete: false, mask: guide.map(() => false) }
  if (guide.length === 0) return empty
  const band = Math.max(tolerance, 0.0001)
  const dense = densify(stroke, Math.min(0.01, band / 3))
  const mask = guide.map(() => false)
  if (dense.length === 0) return { ...empty, mask }

  let covered = 0
  for (let i = 0; i < guide.length; i++) {
    const sample = guide[i]
    for (let j = 0; j < dense.length; j++) {
      if (dist(sample, dense[j]) <= band) {
        mask[i] = true
        covered += 1
        break
      }
    }
  }

  let proximitySum = 0
  for (const point of dense) {
    let nearest = Infinity
    for (let i = 0; i < guide.length; i++) {
      const distance = dist(point, guide[i])
      if (distance < nearest) nearest = distance
    }
    proximitySum += clamp(1 - nearest / (band * 2), 0, 1)
  }

  const coverage = covered / guide.length
  const proximity = proximitySum / dense.length
  const score = clamp(coverage * 0.7 + proximity * 0.3, 0, 1)
  return {
    coverage,
    proximity,
    score,
    complete: coverage >= COMPLETE_COVERAGE,
    mask
  }
}

/** A real attempt, short of a finished trace. Used only to offer "this mark is enough". */
export function attemptEnough(stroke: StrokePoint[], guide: Point[]): boolean {
  if (guide.length < 2 || stroke.length < 2) return false
  const guideLength = strokeLength(guide)
  return strokeLength(stroke) >= Math.max(0.28, guideLength * 0.28)
}
