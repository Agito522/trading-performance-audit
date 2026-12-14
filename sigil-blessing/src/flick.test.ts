import { describe, expect, it } from 'vitest'
import { DEFAULT_FLICK, detectFlick } from './flick'
import type { FlickSample } from './types'

function gesture(points: Array<[number, number, number]>): FlickSample[] {
  return points.map(([x, y, t]) => ({ x, y, t }))
}

describe('flick detection', () => {
  it('accepts a fast upward flick', () => {
    const result = detectFlick(gesture([
      [180, 420, 0],
      [186, 300, 40],
      [190, 210, 90]
    ]))
    expect(result.ok).toBe(true)
    expect(result.reason).toBe('ok')
    expect(result.distance).toBeGreaterThan(DEFAULT_FLICK.minDistance)
    expect(result.velocity).toBeGreaterThan(DEFAULT_FLICK.minVelocity)
    expect(result.angleDeg).toBeLessThan(DEFAULT_FLICK.maxAngleDeg)
  })

  it('uses the fast ending of a gesture that started slowly', () => {
    const result = detectFlick(gesture([
      [100, 500, 0],
      [100, 470, 500],
      [108, 250, 580]
    ]))
    expect(result.ok).toBe(true)
  })

  it('rejects a slow upward drag', () => {
    const result = detectFlick(gesture([
      [100, 400, 0],
      [104, 200, 900]
    ]))
    expect(result.ok).toBe(false)
    expect(result.reason).toBe('slow')
  })

  it('rejects a short upward jab', () => {
    const result = detectFlick(gesture([
      [100, 300, 0],
      [102, 270, 40]
    ]))
    expect(result.ok).toBe(false)
    expect(result.reason).toBe('short')
  })

  it('rejects a fast downward swipe', () => {
    const result = detectFlick(gesture([
      [100, 200, 0],
      [104, 420, 80]
    ]))
    expect(result.ok).toBe(false)
    expect(result.reason).toBe('direction')
  })

  it('rejects a fast sideways swipe', () => {
    const result = detectFlick(gesture([
      [40, 300, 0],
      [240, 280, 80]
    ]))
    expect(result.ok).toBe(false)
    expect(result.reason).toBe('direction')
  })

  it('rejects an empty gesture', () => {
    expect(detectFlick([]).reason).toBe('empty')
    expect(detectFlick(gesture([[10, 10, 0]])).ok).toBe(false)
  })
})
