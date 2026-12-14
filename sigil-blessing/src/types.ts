export interface Localized {
  en: string
  'zh-Hant': string
}

export type SigilSound = 'bell' | 'chime'

export interface SigilPath {
  closed: boolean
  /** 0 keeps corners. 1 uses a smooth curve through the anchors. */
  smoothing: number
  anchors: [number, number][]
}

export interface Sigil {
  id: string
  order: number
  pack: string
  name: Localized
  tradition: Localized
  origin: Localized
  purpose: Localized
  path: SigilPath
  color: string
  glow: string
  sound: SigilSound
  difficulty: number
}

export type PackAvailability = 'included' | 'future-purchase'
export type PriceModel = 'free' | 'one-time'

export interface SigilPack {
  id: string
  availability: PackAvailability
  priceModel: PriceModel
  priceDisplay: Localized
  note?: Localized
}

export interface Point {
  x: number
  y: number
}

export interface StrokePoint extends Point {
  /** Do not connect a line from the previous point. A lifted finger starts a new run. */
  breakBefore?: boolean
}

export interface TraceScore {
  coverage: number
  proximity: number
  score: number
  complete: boolean
  mask: boolean[]
}

export type CircleDirection = 'clockwise' | 'counterclockwise' | 'undecided'

export interface FlickSample {
  x: number
  y: number
  t: number
}

export interface FlickOptions {
  minDistance: number
  /** Pixels per millisecond. */
  minVelocity: number
  maxAngleDeg: number
  windowMs: number
}

export type FlickReason = 'ok' | 'short' | 'slow' | 'direction' | 'empty'

export interface FlickResult {
  ok: boolean
  distance: number
  velocity: number
  angleDeg: number
  reason: FlickReason
}
