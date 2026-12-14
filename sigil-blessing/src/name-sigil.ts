import type { Point, Sigil } from './types'

type Side = 'right' | 'left' | 'through' | 'slant'

interface Notch {
  side: Side
  count: number
}

/**
 * Simplified one-notch-per-letter map inspired by Ogham groups.
 * It is a personal gesture for tracing, not a scholarly transcription.
 * Letters Ogham did not have are given a nearby, gentle notch so the name still draws.
 */
const LATIN: Record<string, Notch> = {
  B: { side: 'right', count: 1 },
  L: { side: 'right', count: 2 },
  F: { side: 'right', count: 3 },
  S: { side: 'right', count: 4 },
  N: { side: 'right', count: 5 },
  H: { side: 'left', count: 1 },
  D: { side: 'left', count: 2 },
  T: { side: 'left', count: 3 },
  C: { side: 'left', count: 4 },
  Q: { side: 'left', count: 5 },
  M: { side: 'slant', count: 1 },
  G: { side: 'slant', count: 2 },
  Z: { side: 'slant', count: 4 },
  R: { side: 'slant', count: 5 },
  A: { side: 'through', count: 1 },
  O: { side: 'through', count: 2 },
  U: { side: 'through', count: 3 },
  E: { side: 'through', count: 4 },
  I: { side: 'through', count: 5 },
  J: { side: 'through', count: 2 },
  K: { side: 'left', count: 4 },
  P: { side: 'right', count: 1 },
  V: { side: 'right', count: 3 },
  W: { side: 'through', count: 3 },
  X: { side: 'slant', count: 4 },
  Y: { side: 'through', count: 2 }
}

const PREVIEW: Point[] = [
  { x: 0.5, y: 0.86 },
  { x: 0.5, y: 0.66 },
  { x: 0.72, y: 0.66 },
  { x: 0.5, y: 0.66 },
  { x: 0.5, y: 0.46 },
  { x: 0.3, y: 0.46 },
  { x: 0.5, y: 0.46 },
  { x: 0.5, y: 0.16 }
]

function notchesFor(name: string): Notch[] {
  const stripped = name.normalize('NFKD').replace(/\p{M}/gu, '')
  const notches: Notch[] = []
  for (const char of Array.from(stripped)) {
    if (notches.length >= 8) break
    if (/\s/u.test(char)) continue
    const letter = LATIN[char.toUpperCase()]
    if (letter) {
      notches.push(letter)
      continue
    }
    const code = char.codePointAt(0) ?? 0
    if (code < 48) continue
    const sides: Side[] = ['right', 'left', 'through', 'slant']
    notches.push({ side: sides[code % 4], count: (code % 3) + 2 })
  }
  return notches
}

export function nameToAnchors(name: string): Point[] {
  const notches = notchesFor(name)
  const stem = 0.5
  const anchors: Point[] = [{ x: stem, y: 0.88 }]
  if (notches.length === 0) {
    anchors.push({ x: stem, y: 0.14 })
    return anchors
  }
  const top = 0.2
  const bottom = 0.78
  notches.forEach((notch, index) => {
    const y = notches.length === 1
      ? (top + bottom) / 2
      : bottom - ((bottom - top) * index) / (notches.length - 1)
    const reach = 0.045 * notch.count
    anchors.push({ x: stem, y })
    if (notch.side === 'right') {
      anchors.push({ x: stem + reach, y })
    } else if (notch.side === 'left') {
      anchors.push({ x: stem - reach, y })
    } else if (notch.side === 'through') {
      anchors.push({ x: stem + reach * 0.55, y })
      anchors.push({ x: stem - reach * 0.55, y })
    } else {
      anchors.push({ x: stem + reach, y: y - 0.03 })
    }
    anchors.push({ x: stem, y })
  })
  anchors.push({ x: stem, y: 0.1 })
  return anchors
}

export function buildNameSigil(name: string, preview = false): Sigil {
  const anchors = (preview ? PREVIEW : nameToAnchors(name)).map((point) => {
    const pair: [number, number] = [
      Math.round(point.x * 1000) / 1000,
      Math.round(point.y * 1000) / 1000
    ]
    return pair
  })
  const label = name.trim()
  return {
    id: 'name-stem',
    order: 6,
    pack: 'starter',
    name: {
      en: label || 'Their name',
      'zh-Hant': label || '對方的名字'
    },
    tradition: {
      en: 'Ogham-inspired',
      'zh-Hant': '歐甘啟發'
    },
    origin: {
      en: 'A vertical stem with notches drawn from their name, inspired by Ogham. It is a personal gesture, not a historical spelling.',
      'zh-Hant': '依對方名字畫成的主幹與刻痕，靈感來自歐甘文。這是一份個人的心意，不是歷史拼寫。'
    },
    purpose: {
      en: 'A stem grown from their name',
      'zh-Hant': '依對方名字長出的主幹'
    },
    path: {
      closed: false,
      smoothing: 0,
      anchors
    },
    color: '#F2FBFF',
    glow: '#7AA8FF',
    sound: 'chime',
    difficulty: 0.5
  }
}
