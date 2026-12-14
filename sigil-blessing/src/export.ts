import { Muxer, ArrayBufferTarget } from 'mp4-muxer'
import { VIDEO_FPS, VIDEO_HEIGHT, VIDEO_SECONDS, VIDEO_WIDTH, drawVideoFrame, type VideoCast } from './scene'

export interface ExportResult {
  blob: Blob
  filename: string
  mime: string
  kind: 'mp4' | 'webm' | 'png'
}

const TOTAL_FRAMES = Math.round(VIDEO_FPS * VIDEO_SECONDS)

function paintFrame(ctx: CanvasRenderingContext2D, cast: VideoCast, index: number): void {
  const time = TOTAL_FRAMES === 1 ? 1 : index / (TOTAL_FRAMES - 1)
  drawVideoFrame(ctx, VIDEO_WIDTH, VIDEO_HEIGHT, time, cast)
}

function makeCanvas(): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  const canvas = document.createElement('canvas')
  canvas.width = VIDEO_WIDTH
  canvas.height = VIDEO_HEIGHT
  const ctx = canvas.getContext('2d', { alpha: false })
  if (!ctx) return null
  return { canvas, ctx }
}

async function pickAvcCodec(): Promise<string | null> {
  if (typeof VideoEncoder === 'undefined') return null
  const candidates = ['avc1.420028', 'avc1.4d001f', 'avc1.640028', 'avc1.42001f']
  for (const codec of candidates) {
    try {
      const support = await VideoEncoder.isConfigSupported({
        codec,
        width: VIDEO_WIDTH,
        height: VIDEO_HEIGHT,
        bitrate: 2_400_000,
        framerate: VIDEO_FPS,
        avc: { format: 'avc' },
        hardwareAcceleration: 'no-preference'
      })
      if (support.supported) return codec
    } catch {
      /* try the next profile */
    }
  }
  return null
}

async function encodeMp4(cast: VideoCast): Promise<ExportResult> {
  const surface = makeCanvas()
  if (!surface) throw new Error('canvas')
  const codec = await pickAvcCodec()
  if (!codec) throw new Error('codec')

  const target = new ArrayBufferTarget()
  const muxer = new Muxer({
    target,
    video: { codec: 'avc', width: VIDEO_WIDTH, height: VIDEO_HEIGHT },
    fastStart: 'in-memory',
    firstTimestampBehavior: 'offset'
  })

  let encoderError: Error | null = null
  const encoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (error) => {
      encoderError = error instanceof Error ? error : new Error(String(error))
    }
  })
  encoder.configure({
    codec,
    width: VIDEO_WIDTH,
    height: VIDEO_HEIGHT,
    bitrate: 2_400_000,
    framerate: VIDEO_FPS,
    latencyMode: 'quality',
    hardwareAcceleration: 'no-preference',
    avc: { format: 'avc' }
  })

  const frameDuration = Math.round(1_000_000 / VIDEO_FPS)
  for (let index = 0; index < TOTAL_FRAMES; index++) {
    paintFrame(surface.ctx, cast, index)
    const frame = new VideoFrame(surface.canvas, {
      timestamp: index * frameDuration,
      duration: frameDuration
    })
    encoder.encode(frame, { keyFrame: index % VIDEO_FPS === 0 })
    frame.close()
    if (encoderError) throw encoderError
  }
  await encoder.flush()
  if (encoderError) throw encoderError
  muxer.finalize()
  encoder.close()

  const blob = new Blob([target.buffer], { type: 'video/mp4' })
  if (blob.size < 1000) throw new Error('empty mp4')
  return { blob, filename: 'sigil-blessing.mp4', mime: 'video/mp4', kind: 'mp4' }
}

function recorderMime(): { mime: string; kind: 'mp4' | 'webm' } | null {
  if (typeof MediaRecorder === 'undefined') return null
  const options: Array<{ mime: string; kind: 'mp4' | 'webm' }> = [
    { mime: 'video/mp4;codecs=avc1', kind: 'mp4' },
    { mime: 'video/mp4', kind: 'mp4' },
    { mime: 'video/webm;codecs=vp9', kind: 'webm' },
    { mime: 'video/webm;codecs=vp8', kind: 'webm' },
    { mime: 'video/webm', kind: 'webm' }
  ]
  return options.find((option) => MediaRecorder.isTypeSupported(option.mime)) ?? null
}

async function encodeRecorder(cast: VideoCast): Promise<ExportResult> {
  const surface = makeCanvas()
  const chosen = recorderMime()
  if (!surface || !chosen || typeof surface.canvas.captureStream !== 'function') {
    throw new Error('recorder')
  }
  const stream = surface.canvas.captureStream(VIDEO_FPS)
  const recorder = new MediaRecorder(stream, { mimeType: chosen.mime, videoBitsPerSecond: 2_500_000 })
  const chunks: Blob[] = []
  recorder.ondataavailable = (event) => {
    if (event.data.size > 0) chunks.push(event.data)
  }
  const stopped = new Promise<void>((resolve, reject) => {
    recorder.onstop = () => resolve()
    recorder.onerror = () => reject(new Error('recorder error'))
  })
  recorder.start()
  const frameMs = 1000 / VIDEO_FPS
  for (let index = 0; index < TOTAL_FRAMES; index++) {
    paintFrame(surface.ctx, cast, index)
    await new Promise((resolve) => window.setTimeout(resolve, frameMs))
  }
  recorder.stop()
  await stopped
  stream.getTracks().forEach((track) => track.stop())
  const mime = recorder.mimeType || chosen.mime
  const kind = mime.includes('mp4') ? 'mp4' : 'webm'
  const blob = new Blob(chunks, { type: mime })
  if (blob.size < 1000) throw new Error('empty recording')
  return { blob, filename: `sigil-blessing.${kind}`, mime, kind }
}

async function encodePng(cast: VideoCast): Promise<ExportResult> {
  const surface = makeCanvas()
  if (!surface) throw new Error('canvas')
  paintFrame(surface.ctx, cast, Math.round(TOTAL_FRAMES * 0.62))
  const blob = await new Promise<Blob | null>((resolve) => surface.canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('png')
  return { blob, filename: 'sigil-blessing.png', mime: 'image/png', kind: 'png' }
}

/** MP4 when the browser can encode it, then WebM, then a still picture. */
export async function exportCast(cast: VideoCast): Promise<ExportResult> {
  try {
    return await encodeMp4(cast)
  } catch (error) {
    console.warn('MP4 export was not available.', error)
  }
  try {
    return await encodeRecorder(cast)
  } catch (error) {
    console.warn('Video recording was not available.', error)
  }
  return encodePng(cast)
}

export async function shareFile(file: File, title: string, text: string): Promise<'shared' | 'cancelled' | 'unsupported' | 'failed'> {
  const nav = navigator as Navigator & { canShare?: (data: ShareData) => boolean }
  if (nav.share && nav.canShare) {
    try {
      if (nav.canShare({ files: [file] })) {
        await nav.share({ files: [file], title, text })
        return 'shared'
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled'
      return 'failed'
    }
  }
  return 'unsupported'
}

export function downloadBlob(blob: Blob, filename: string): string {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 4000)
  return url
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const area = document.createElement('textarea')
    area.value = text
    area.setAttribute('readonly', '')
    area.style.position = 'fixed'
    area.style.left = '-999px'
    document.body.append(area)
    area.select()
    const ok = document.execCommand('copy')
    area.remove()
    return ok
  }
}
