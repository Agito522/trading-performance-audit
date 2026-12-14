import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const wav = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), '../public/audio/ambient-loop.wav'))

function samples(data: Buffer, channels: number): Int16Array {
  const frames = data.length / (2 * channels)
  const out = new Int16Array(frames * channels)
  for (let i = 0; i < out.length; i++) out[i] = data.readInt16LE(i * 2)
  return out
}

function energy(data: Int16Array, channels: number, channel: number, sampleRate: number, freq: number): number {
  let real = 0
  let imag = 0
  const frames = data.length / channels
  for (let i = 0; i < frames; i += 8) {
    const angle = 2 * Math.PI * freq * (i / sampleRate)
    const sample = data[i * channels + channel] / 32767
    real += sample * Math.cos(angle)
    imag -= sample * Math.sin(angle)
  }
  return real * real + imag * imag
}

describe('original Zen loop', () => {
  it('is sparse pentatonic bells that loop cleanly, without a steady drone', () => {
    expect(wav.toString('ascii', 0, 4)).toBe('RIFF')
    expect(wav.toString('ascii', 8, 12)).toBe('WAVE')
    expect(wav.readUInt16LE(20)).toBe(1)
    expect(wav.readUInt16LE(22)).toBe(2)
    const sampleRate = wav.readUInt32LE(24)
    expect(sampleRate).toBe(22050)
    expect(wav.readUInt16LE(34)).toBe(16)
    expect(wav.toString('ascii', 36, 40)).toBe('data')
    const data = wav.subarray(44)
    const frames = data.length / 4
    expect(frames / sampleRate).toBeCloseTo(36, 5)

    const pcm = samples(data, 2)
    const left0 = pcm[0]
    const left1 = pcm[2]
    const leftLast = pcm[(frames - 1) * 2]
    const right0 = pcm[1]
    const right1 = pcm[3]
    const rightLast = pcm[(frames - 1) * 2 + 1]
    expect(Math.abs((left0 - leftLast) - (left1 - left0))).toBeLessThan(40)
    expect(Math.abs((right0 - rightLast) - (right1 - right0))).toBeLessThan(40)

    let peak = 0
    let difference = 0
    for (let i = 0; i < frames; i += 10) {
      const left = Math.abs(pcm[i * 2])
      const right = Math.abs(pcm[i * 2 + 1])
      peak = Math.max(peak, left, right)
      difference += Math.abs(pcm[i * 2] - pcm[i * 2 + 1])
    }
    expect(peak / 32767).toBeGreaterThan(0.2)
    expect(peak / 32767).toBeLessThan(0.5)
    expect(difference).toBeGreaterThan(100)

    const bowl = energy(pcm, 2, 0, sampleRate, 220)
    const lowBowl = energy(pcm, 2, 0, sampleRate, 146.832)
    const hum = energy(pcm, 2, 0, sampleRate, 110)
    const hiss = energy(pcm, 2, 0, sampleRate, 2000)
    expect(bowl).toBeGreaterThan(hiss * 4)
    expect(lowBowl).toBeGreaterThan(hiss * 4)
    expect(bowl).toBeGreaterThan(hum * 3)
    expect(lowBowl).toBeGreaterThan(hum * 3)

    const window = Math.floor(sampleRate * 0.35)
    let quiet = Number.POSITIVE_INFINITY
    let loud = 0
    for (let frame = 0; frame + window < frames; frame += window) {
      let sum = 0
      for (let i = 0; i < window; i++) {
        const sample = pcm[(frame + i) * 2] / 32767
        sum += sample * sample
      }
      const rms = Math.sqrt(sum / window)
      quiet = Math.min(quiet, rms)
      loud = Math.max(loud, rms)
    }
    expect(loud).toBeGreaterThan(quiet * 4)
  })
})