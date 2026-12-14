import { describe, expect, it } from 'vitest'
import { circleDirection, directionHint } from './clockwise'
import { circleSamples } from './geometry'
import type { Point } from './types'

const center: Point = { x: 0, y: 0 }

describe('clockwise detection', () => {
  const clockwise: Point[] = [
    { x: 0, y: -1 },
    { x: 1, y: 0 },
    { x: 0, y: 1 },
    { x: -1, y: 0 },
    { x: 0, y: -1 }
  ]

  it('reads a screen-clockwise loop as clockwise', () => {
    expect(circleDirection(clockwise, center, 0.5)).toBe('clockwise')
  })

  it('reads the opposite loop as counterclockwise', () => {
    expect(circleDirection([...clockwise].reverse(), center, 0.5)).toBe('counterclockwise')
  })

  it('stays undecided until there is a real arc', () => {
    expect(circleDirection([{ x: 0, y: -1 }, { x: 0.05, y: -1 }], center, 0.5)).toBe('undecided')
    expect(circleDirection([
      { x: 0, y: -1 },
      { x: 0.1, y: -1 },
      { x: 0.2, y: -1 }
    ], center, 0.5)).toBe('undecided')
  })

  it('matches the ritual circle samples', () => {
    const samples = circleSamples(0.5, 0.5, 0.36, 0.02)
    expect(circleDirection(samples, { x: 0.5, y: 0.5 }, 0.4)).toBe('clockwise')
    expect(circleDirection([...samples].reverse(), { x: 0.5, y: 0.5 }, 0.4)).toBe('counterclockwise')
  })

  it('hints at clockwise and never rejects the other direction', () => {
    expect(directionHint('counterclockwise')).toBe('try-clockwise')
    expect(directionHint('clockwise')).toBe('none')
    expect(directionHint('undecided')).toBe('none')
    expect(directionHint('counterclockwise')).not.toBe('reject')
  })
})
