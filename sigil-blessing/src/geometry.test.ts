import { describe, expect, it } from 'vitest'
import { circleSamples, densify, samplePath, strokeLength } from './geometry'

describe('guide sampling', () => {
  it('closes a smoothed circle and keeps it evenly spaced', () => {
    const samples = samplePath(
      [
        { x: 0.5, y: 0.24 },
        { x: 0.68, y: 0.32 },
        { x: 0.76, y: 0.5 },
        { x: 0.68, y: 0.68 },
        { x: 0.5, y: 0.76 },
        { x: 0.32, y: 0.68 },
        { x: 0.24, y: 0.5 },
        { x: 0.32, y: 0.32 }
      ],
      true,
      1,
      0.02
    )
    expect(samples.length).toBeGreaterThan(20)
    const first = samples[0]
    const last = samples[samples.length - 1]
    expect(Math.hypot(first.x - last.x, first.y - last.y)).toBeLessThan(0.03)
    for (let i = 1; i < samples.length; i++) {
      expect(Math.hypot(samples[i].x - samples[i - 1].x, samples[i].y - samples[i - 1].y)).toBeLessThan(0.035)
    }
  })

  it('does not invent a bridge across a lifted finger', () => {
    const dense = densify([
      { x: 0.1, y: 0.5 },
      { x: 0.2, y: 0.5 },
      { x: 0.8, y: 0.5, breakBefore: true }
    ], 0.05)
    expect(dense.some((point) => point.x > 0.25 && point.x < 0.75)).toBe(false)
    expect(dense[dense.length - 1]).toEqual({ x: 0.8, y: 0.5 })
  })

  it('samples the ritual circle clockwise from the top', () => {
    const samples = circleSamples(0.5, 0.5, 0.36, 0.05)
    expect(samples[0].y).toBeLessThan(0.5)
    expect(samples[0].x).toBeCloseTo(0.5, 1)
    const quarter = samples[Math.floor(samples.length / 4)]
    expect(quarter.x).toBeGreaterThan(0.5)
  })

  it('measures length without counting a break', () => {
    const length = strokeLength([
      { x: 0, y: 0 },
      { x: 0.4, y: 0 },
      { x: 0.4, y: 0.3, breakBefore: true }
    ])
    expect(length).toBeCloseTo(0.4, 5)
  })
})
