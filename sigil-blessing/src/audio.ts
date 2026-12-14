let context: AudioContext | null = null
let muted = false
let started = false
let ambientSource: AudioBufferSourceNode | null = null
let ambientGain: GainNode | null = null
let ambientBuffer: AudioBuffer | null = null
let ambientToken = 0
let ambientFailed = false
let usingSynth = false
let synthStop: (() => void) | null = null

export function isMuted(): boolean {
  return muted
}

function audioContext(): AudioContext | null {
  const Ctx = window.AudioContext
    ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctx) return null
  if (!context) context = new Ctx()
  return context
}

function stopSynth(): void {
  synthStop?.()
  synthStop = null
  usingSynth = false
}

function startSynth(): void {
  const ctx = audioContext()
  if (!ctx || muted || usingSynth) return
  usingSynth = true
  const master = ctx.createGain()
  master.gain.value = 0.04
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = 640
  const merger = ctx.createChannelMerger(2)
  merger.connect(filter)
  filter.connect(master)
  master.connect(ctx.destination)
  const nodes: OscillatorNode[] = []
  const add = (freq: number, gainValue: number, channels: number[]) => {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.value = freq
    gain.gain.value = gainValue
    osc.connect(gain)
    for (const channel of channels) gain.connect(merger, 0, channel)
    osc.start()
    nodes.push(osc)
  }
  add(110, 0.34, [0, 1])
  add(165, 0.16, [0, 1])
  add(220, 0.08, [0, 1])
  synthStop = () => {
    nodes.forEach((osc) => {
      try { osc.stop() } catch { /* already stopped */ }
    })
    master.disconnect()
  }
}

function stopAmbient(): void {
  try { ambientSource?.stop() } catch { /* already stopped */ }
  ambientSource?.disconnect()
  ambientGain?.disconnect()
  ambientSource = null
  ambientGain = null
}

/** Original Zen loop. Played from a buffer so the join stays clean, and kept under the chimes. */
async function beginAmbient(): Promise<void> {
  if (muted || ambientSource || usingSynth) return
  if (ambientFailed) {
    startSynth()
    return
  }
  const ctx = audioContext()
  if (!ctx) return
  const token = ++ambientToken
  try {
    if (!ambientBuffer) {
      const response = await fetch(`${import.meta.env.BASE_URL}audio/ambient-loop.wav`)
      if (!response.ok) throw new Error('missing loop')
      const data = await response.arrayBuffer()
      if (token !== ambientToken || muted) return
      ambientBuffer = await ctx.decodeAudioData(data.slice(0))
    }
    if (token !== ambientToken || muted || ambientSource) return
    const source = ctx.createBufferSource()
    source.buffer = ambientBuffer
    source.loop = true
    const gain = ctx.createGain()
    gain.gain.value = 0.16
    source.connect(gain)
    gain.connect(ctx.destination)
    source.start()
    ambientSource = source
    ambientGain = gain
  } catch {
    if (token !== ambientToken || muted) return
    ambientFailed = true
    startSynth()
  }
}

/** Call from a tap or drag. Browsers block sound until then. */
export async function unlockAudio(): Promise<void> {
  const ctx = audioContext()
  if (ctx && ctx.state === 'suspended') {
    try { await ctx.resume() } catch { /* ignore */ }
  }
  if (started) return
  started = true
  if (!muted) void beginAmbient()
}

export function setMuted(next: boolean): void {
  muted = next
  ambientToken += 1
  if (muted) {
    stopAmbient()
    stopSynth()
    return
  }
  if (!started) return
  void beginAmbient()
}

export function toggleMuted(): boolean {
  setMuted(!muted)
  return muted
}

export function vibrate(pattern: number | number[]): void {
  try {
    navigator.vibrate?.(pattern)
  } catch {
    /* This browser does not vibrate. */
  }
}

function tone(frequency: number, duration: number, gainValue: number, delay = 0): void {
  const ctx = audioContext()
  if (!ctx || muted) return
  const now = ctx.currentTime + delay
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = 2800
  osc.type = 'sine'
  osc.frequency.setValueAtTime(frequency, now)
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, gainValue), now + 0.02)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)
  osc.connect(filter)
  filter.connect(gain)
  gain.connect(ctx.destination)
  osc.start(now)
  osc.stop(now + duration + 0.05)
}

export function playChime(kind: 'circle' | 'trace' | 'seal'): void {
  if (kind === 'circle') {
    tone(523.25, 1.5, 0.11)
    tone(784, 1.3, 0.045, 0.03)
  } else if (kind === 'trace') {
    tone(659.25, 1.15, 0.09)
    tone(987.77, 1, 0.035, 0.02)
  } else {
    tone(392, 1.8, 0.11)
    tone(587.33, 1.6, 0.05, 0.05)
    tone(784, 1.3, 0.03, 0.1)
  }
}

export function playWhoosh(): void {
  const ctx = audioContext()
  if (!ctx || muted) return
  const length = Math.floor(ctx.sampleRate * 0.48)
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length)
  const source = ctx.createBufferSource()
  source.buffer = buffer
  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.Q.value = 0.65
  const gain = ctx.createGain()
  const now = ctx.currentTime
  filter.frequency.setValueAtTime(320, now)
  filter.frequency.exponentialRampToValueAtTime(1900, now + 0.16)
  filter.frequency.exponentialRampToValueAtTime(280, now + 0.46)
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(0.22, now + 0.04)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.46)
  source.connect(filter)
  filter.connect(gain)
  gain.connect(ctx.destination)
  source.start(now)
}
