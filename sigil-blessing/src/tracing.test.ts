import { describe, expect, it } from 'vitest'
import { COMPLETE_COVERAGE, attemptEnough, qualityKey, scoreTrace, toleranceFor } from './tracing'
import type { Point, StrokePoint } from './types'

function line(y: number, count = 80): Point[] {
  return Array.from({ length: count }, (_, index) => ({
    x: 0.1 + (0.8 * index) / (count - 1),
    y
  }))
}

describe('tracing score', () => {
  const guide = line(0.5)
  const tolerance = 0.08

  it('gives a bright score to a trace that follows the path', () => {
    const score = scoreTrace(guide, guide, tolerance)
    expect(score.coverage).toBe(1)
    expect(score.proximity).toBeGreaterThan(0.95)
    expect(score.score).toBeGreaterThan(0.9)
    expect(score.complete).toBe(true)
  })

  it('does not fail a wobbly trace that stays inside the band', () => {
    const wobbly: StrokePoint[] = guide.map((point, index) => ({
      x: point.x,
      y: point.y + (index % 2 === 0 ? 0.03 : -0.03)
    }))
    const score = scoreTrace(guide, wobbly, tolerance)
    expect(score.complete).toBe(true)
    expect(score.score).toBeGreaterThan(0.75)
  })

  it('keeps a far stroke from covering the path', () => {
    const far = line(0.5 + 0.3)
    const score = scoreTrace(guide, far, tolerance)
    expect(score.coverage).toBe(0)
    expect(score.complete).toBe(false)
    expect(score.score).toBeLessThan(0.2)
  })

  it('completes once most of the path is covered and not before', () => {
    const early = scoreTrace(guide, guide.slice(0, 30), tolerance)
    expect(early.coverage).toBeLessThan(COMPLETE_COVERAGE)
    expect(early.complete).toBe(false)

    const enough = scoreTrace(guide, guide.slice(0, 70), tolerance)
    expect(enough.coverage).toBeGreaterThanOrEqual(COMPLETE_COVERAGE)
    expect(enough.complete).toBe(true)
  })

  it('accepts a stroke that lifts and continues', () => {
    const first = guide.slice(0, 40)
    const second: StrokePoint[] = guide.slice(40).map((point, index) => ({
      ...point,
      breakBefore: index === 0
    }))
    const score = scoreTrace(guide, [...first, ...second], tolerance)
    expect(score.complete).toBe(true)
  })

  it('scores an empty stroke as not started', () => {
    const score = scoreTrace(guide, [], tolerance)
    expect(score.score).toBe(0)
    expect(score.complete).toBe(false)
    expect(score.mask.every((covered) => !covered)).toBe(true)
  })

  it('keeps the tolerance band forgiving', () => {
    expect(toleranceFor(0)).toBeGreaterThanOrEqual(0.1)
    expect(toleranceFor(1)).toBeGreaterThanOrEqual(0.07)
    expect(toleranceFor(1)).toBeLessThan(toleranceFor(0))
  })

  it('treats a partial attempt as enough to continue without calling it complete', () => {
    const partial = guide.slice(0, 40)
    const score = scoreTrace(guide, partial, tolerance)
    expect(score.complete).toBe(false)
    expect(attemptEnough(partial, guide)).toBe(true)
    expect(attemptEnough(guide.slice(0, 2), guide)).toBe(false)
  })

  it('maps brightness words without a failing grade', () => {
    expect(qualityKey(0.9)).toBe('qualityRadiant')
    expect(qualityKey(0.7)).toBe('qualitySteady')
    expect(qualityKey(0.2)).toBe('qualityGentle')
  })
})
