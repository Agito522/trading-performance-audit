import {
  isMuted,
  playChime,
  playWhoosh,
  toggleMuted,
  unlockAudio,
  vibrate
} from './audio'
import { sigilsForChoose } from './catalog'
import { circleDirection, directionHint } from './clockwise'
import { copyText, downloadBlob, exportCast, shareFile, type ExportResult } from './export'
import {
  circleSamples,
  samplePath,
  toPoints
} from './geometry'
import {
  buildShareText,
  clampText,
  detectLocale,
  fill,
  htmlLang,
  otherLocale,
  t,
  textOf,
  type Locale,
  type MessageKey
} from './i18n'
import { buildNameSigil } from './name-sigil'
import {
  clearEmbers,
  drawCastBoard,
  drawCircuitFrame,
  drawCovered,
  drawAuraRing,
  drawEmbers,
  drawGuide,
  drawFingerLight,
  drawInk,
  drawMetalRing,
  drawIntention,
  drawMotes,
  drawOpeningCircle,
  drawPurify,
  drawQuarters,
  drawVelvet,
  spawnEmber,
  type VideoCast
} from './scene'
import { attemptEnough, qualityKey, scoreTrace, toleranceFor } from './tracing'
import type { CircleDirection, FlickSample, Sigil, StrokePoint, TraceScore } from './types'
import { DEFAULT_FLICK, detectFlick } from './flick'

type ScreenName = 'choose' | 'target' | 'draw' | 'cast'
type DrawPhase = 'intention' | 'purify' | 'circle' | 'sigil' | 'seal'
type CastMode = 'aim' | 'flying' | 'done'

const PHASES: DrawPhase[] = ['intention', 'purify', 'circle', 'sigil', 'seal']
const PHASE_KEY: Record<DrawPhase, MessageKey> = {
  intention: 'phaseIntention',
  purify: 'phasePurify',
  circle: 'phaseCircle',
  sigil: 'phaseSigil',
  seal: 'phaseSeal'
}

const RITUAL_CIRCLE = circleSamples(0.5, 0.5, 0.36, 0.012)
const CIRCLE_CENTER = { x: 0.5, y: 0.5 }

const state = {
  locale: 'en' as Locale,
  screen: 'choose' as ScreenName,
  hintSeen: false,
  sigil: null as Sigil | null,
  name: '',
  blessing: '',
  phase: 'intention' as DrawPhase,
  purifyStart: 0,
  circleStroke: [] as StrokePoint[],
  sigilStroke: [] as StrokePoint[],
  circleScore: null as TraceScore | null,
  sigilScore: null as TraceScore | null,
  circleDir: 'undecided' as CircleDirection,
  offerAccept: false,
  castMode: 'aim' as CastMode,
  letGoRevealed: false,
  status: ''
}

let sigilGuide: ReturnType<typeof samplePath> = []
let timers: number[] = []
let pointerDown = false
let activeStroke: 'circle' | 'sigil' | null = null
let chimed = false
let pendingAdvance = false
let advanceArmed = false
let lastLive = ''
let flickSamples: FlickSample[] = []
let castStartedAt = 0
let castToken = 0
let exportPending = false
let exportResult: ExportResult | null = null
let revealStarted = false
let shareObjectUrl: string | null = null

function say(key: MessageKey): string {
  return t(state.locale, key)
}

function esc(value: string): string {
  return value.replace(/[&<>"']/g, (char) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char] ?? char
  ))
}

function announce(text: string): void {
  if (!text || text === lastLive) return
  lastLive = text
  const live = document.getElementById('live')
  if (!live) return
  live.textContent = ''
  window.setTimeout(() => { live.textContent = text }, 30)
}

function arm(ms: number, fn: () => void): void {
  const id = window.setTimeout(fn, ms)
  timers.push(id)
}

function clearArms(): void {
  timers.forEach((id) => window.clearTimeout(id))
  timers = []
  advanceArmed = false
}

function screenEl(): HTMLElement {
  const screen = document.getElementById('screen')
  if (!screen) throw new Error('missing screen')
  return screen
}

function shareText(): string {
  return buildShareText(state.locale, state.name, state.blessing)
}

function chevron(): string {
  return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5.5 8 12l6.5 6.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>'
}

function soundIcon(muted: boolean): string {
  if (muted) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10h3l4-3v10l-4-3H4zM16 9l5 6M21 9l-5 6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/></svg>'
  }
  return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10h3l4-3v10l-4-3H4zM16 9.5a3.5 3.5 0 0 1 0 5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/></svg>'
}

function syncChrome(): void {
  const back = document.getElementById('back') as HTMLButtonElement | null
  const forLine = document.getElementById('for-line')
  const lang = document.getElementById('lang')
  const mute = document.getElementById('mute')
  if (!back || !forLine || !lang || !mute) return
  const showBack = state.screen === 'target'
    || (state.screen === 'draw' && state.phase !== 'seal')
    || (state.screen === 'cast' && state.castMode === 'aim')
  back.hidden = !showBack
  back.setAttribute('aria-label', say('back'))
  back.innerHTML = chevron()
  const showFor = (state.screen === 'draw' || state.screen === 'cast') && state.name.trim().length > 0
  forLine.hidden = !showFor
  forLine.textContent = fill(say('forLine'), { name: state.name.trim() })
  const other = otherLocale(state.locale)
  lang.textContent = other === 'zh-Hant' ? '繁' : 'EN'
  lang.setAttribute('aria-label', other === 'zh-Hant' ? '繁體中文' : 'English')
  const muted = isMuted()
  mute.setAttribute('aria-label', muted ? say('unmute') : say('mute'))
  mute.setAttribute('aria-pressed', muted ? 'true' : 'false')
  mute.innerHTML = soundIcon(muted)
  document.title = say('appTitle')
  document.documentElement.lang = htmlLang(state.locale)
  document.documentElement.dataset.locale = state.locale
}

function sigilSvg(sigil: Sigil): string {
  const samples = samplePath(toPoints(sigil.path.anchors), sigil.path.closed, sigil.path.smoothing, 0.02)
  const commands = samples.map((point, index) => {
    const verb = index === 0 ? 'M' : 'L'
    return `${verb} ${(point.x * 100).toFixed(2)} ${(point.y * 100).toFixed(2)}`
  }).join(' ')
  const d = sigil.path.closed ? `${commands} Z` : commands
  const id = sigil.id.replace(/[^a-z0-9-]/gi, '')
  return `<svg viewBox="0 0 100 100" aria-hidden="true">
    <defs>
      <radialGradient id="halo-${id}" cx="50%" cy="46%" r="50%">
        <stop offset="0%" stop-color="${sigil.glow}" stop-opacity="0.42"/>
        <stop offset="72%" stop-color="${sigil.glow}" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <circle cx="50" cy="48" r="34" fill="url(#halo-${id})"/>
    <path d="${d}" fill="none" stroke="${sigil.color}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`
}

function mount(): void {
  const screen = screenEl()
  screen.dataset.screen = state.screen
  delete screen.dataset.phase
  delete screen.dataset.cast
  if (state.screen === 'choose') mountChoose(screen)
  else if (state.screen === 'target') mountTarget(screen)
  else if (state.screen === 'draw') mountDraw(screen)
  else mountCast(screen)
  syncChrome()
}

function mountChoose(screen: HTMLElement): void {
  const cards = sigilsForChoose().map((sigil) => {
    const name = textOf(state.locale, sigil.name)
    const purpose = textOf(state.locale, sigil.purpose)
    const tradition = textOf(state.locale, sigil.tradition)
    const label = fill(say('cardLabel'), { name, purpose, tradition })
    return `<button class="card" type="button" data-id="${esc(sigil.id)}" style="--glow:${sigil.glow}" aria-label="${esc(label)}">
      <span class="sigil-well">${sigilSvg(sigil)}</span>
      <h2>${esc(name)}</h2>
      <p class="purpose">${esc(purpose)}</p>
      <p class="origin-tag">${esc(tradition)}</p>
    </button>`
  }).join('')
  screen.innerHTML = `<section class="choose stack">
    <p class="eyebrow">${esc(say('sendCare'))}</p>
    <h1>${esc(say('appTitle'))}</h1>
    <p class="first-hint">${state.hintSeen ? '' : esc(say('firstHint'))}</p>
    <div class="gallery" role="group" aria-label="${esc(say('sigilsLabel'))}">${cards}</div>
    <p class="free-line">${esc(say('freeLine'))}</p>
    <p class="disclaimer">${esc(say('disclaimer'))}</p>
  </section>`
  const gallery = screen.querySelector('.gallery')
  gallery?.addEventListener('keydown', (event) => {
    const key = (event as KeyboardEvent).key
    const step = key === 'ArrowRight' ? 1 : key === 'ArrowLeft' ? -1 : key === 'ArrowDown' ? 2 : key === 'ArrowUp' ? -2 : 0
    if (step === 0) return
    const buttons = [...screen.querySelectorAll<HTMLButtonElement>('.card')]
    const index = buttons.findIndex((button) => button === document.activeElement)
    const next = buttons[Math.min(buttons.length - 1, Math.max(0, index + step))]
    next?.focus()
    next?.scrollIntoView({ inline: 'nearest', block: 'nearest' })
    event.preventDefault()
  })
  screen.querySelectorAll<HTMLButtonElement>('.card').forEach((card) => {
    card.addEventListener('click', () => {
      const chosen = sigilsForChoose().find((sigil) => sigil.id === card.dataset.id)
      if (!chosen) return
      state.sigil = chosen
      state.hintSeen = true
      state.screen = 'target'
      void unlockAudio()
      mount()
      document.getElementById('name')?.focus()
    })
  })
}

function contactPicker(): { select: (props: string[], opts: { multiple: boolean }) => Promise<Array<{ name?: string[] }>> } | null {
  const contacts = (navigator as Navigator & {
    contacts?: { select?: (props: string[], opts: { multiple: boolean }) => Promise<Array<{ name?: string[] }>> }
  }).contacts
  if (!contacts || typeof contacts.select !== 'function') return null
  return { select: contacts.select.bind(contacts) }
}

function mountTarget(screen: HTMLElement): void {
  const picker = contactPicker() !== null
  screen.innerHTML = `<section class="stack target">
    <h1>${esc(say('whoTitle'))}</h1>
    <p class="lede">${esc(say('whoBody'))}</p>
    ${picker ? `<button id="pick" class="secondary" type="button">${esc(say('pickContact'))}</button>` : ''}
    <label class="field"><span>${esc(say('nameLabel'))}</span>
      <input id="name" type="text" maxlength="40" autocomplete="name" enterkeyhint="next" placeholder="${esc(say('namePlaceholder'))}" />
    </label>
    <p class="note">${esc(say(picker ? 'contactNotePicker' : 'contactNoteTyped'))}</p>
    <label class="field"><span>${esc(say('blessingLabel'))}</span>
      <input id="blessing" type="text" maxlength="60" enterkeyhint="done" placeholder="${esc(say('blessingPlaceholder'))}" />
    </label>
    <p id="count" class="count"></p>
    <p class="presets-label">${esc(say('presetsLabel'))}</p>
    <div class="presets">
      ${(['preset1', 'preset2', 'preset3'] as const).map((key) =>
        `<button class="preset" type="button" data-preset="${key}">${esc(say(key))}</button>`
      ).join('')}
    </div>
    <button id="next" class="primary" type="button">${esc(say('continue'))}</button>
    <p class="disclaimer">${esc(say('disclaimer'))}</p>
  </section>`
  const nameInput = document.getElementById('name') as HTMLInputElement
  const blessingInput = document.getElementById('blessing') as HTMLInputElement
  const next = document.getElementById('next') as HTMLButtonElement
  nameInput.value = state.name
  blessingInput.value = state.blessing
  const refresh = () => {
    state.name = nameInput.value
    state.blessing = clampText(blessingInput.value, 60)
    if (blessingInput.value !== state.blessing) blessingInput.value = state.blessing
    const count = document.getElementById('count')
    if (count) count.textContent = fill(say('count'), { n: String(Array.from(state.blessing).length) })
    next.disabled = state.name.trim().length === 0
    screen.querySelectorAll<HTMLButtonElement>('.preset').forEach((button) => {
      const key = button.dataset.preset as 'preset1' | 'preset2' | 'preset3'
      button.setAttribute('aria-pressed', say(key) === state.blessing ? 'true' : 'false')
    })
  }
  refresh()
  nameInput.addEventListener('input', refresh)
  blessingInput.addEventListener('input', refresh)
  nameInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && state.name.trim()) goToDraw()
  })
  screen.querySelectorAll<HTMLButtonElement>('.preset').forEach((button) => {
    button.addEventListener('click', () => {
      const key = button.dataset.preset as 'preset1'
      blessingInput.value = say(key)
      refresh()
    })
  })
  document.getElementById('pick')?.addEventListener('click', async () => {
    const pickerApi = contactPicker()
    if (!pickerApi) return
    try {
      const picked = await pickerApi.select(['name'], { multiple: false })
      const name = picked[0]?.name?.[0]
      if (name) {
        nameInput.value = Array.from(name).slice(0, 40).join('')
        refresh()
      }
    } catch {
      /* The person closed the picker. The typed name stays as it was. */
    }
  })
  next.addEventListener('click', () => goToDraw())
}

function goToDraw(): void {
  if (!state.sigil || state.name.trim().length === 0) return
  if (state.sigil.id === 'name-stem') state.sigil = buildNameSigil(state.name.trim())
  state.circleStroke = []
  state.sigilStroke = []
  state.circleScore = null
  state.sigilScore = null
  state.circleDir = 'undecided'
  state.offerAccept = false
  state.phase = 'intention'
  clearEmbers()
  state.screen = 'draw'
  mount()
  enterPhase('intention')
}

function mountDraw(screen: HTMLElement): void {
  screen.innerHTML = `<section class="ritual">
    <div class="dots" aria-hidden="true">
      ${PHASES.map((phase) => `<span class="dot" data-dot="${phase}"></span>`).join('')}
    </div>
    <h1 id="phase-title"></h1>
    <p id="count-num" class="count-num" hidden>3</p>
    <p id="phase-body" class="phase-copy"></p>
    <p id="hint" class="hint"></p>
    <div class="board-wrap"><canvas id="board" class="board"></canvas><div class="holo-brackets" aria-hidden="true"></div></div>
    <p id="blessing-line" class="blessing-line" hidden></p>
    <p id="origin" class="origin-note"></p>
    <button id="accept" class="text-btn" type="button" hidden></button>
    <p class="disclaimer">${esc(say('disclaimer'))}</p>
  </section>`
  const board = document.getElementById('board') as HTMLCanvasElement
  const accept = document.getElementById('accept') as HTMLButtonElement
  accept.addEventListener('click', () => acceptMark())
  board.addEventListener('pointerdown', onDrawDown)
  board.addEventListener('pointermove', onDrawMove)
  board.addEventListener('pointerup', onDrawUp)
  board.addEventListener('pointercancel', onDrawUp)
  syncDrawChrome()
}

function syncDrawChrome(): void {
  const screen = document.getElementById('screen')
  if (!screen || state.screen !== 'draw') return
  screen.dataset.phase = state.phase
  const title = document.getElementById('phase-title')
  const body = document.getElementById('phase-body')
  const hint = document.getElementById('hint')
  const origin = document.getElementById('origin')
  const accept = document.getElementById('accept') as HTMLButtonElement | null
  const count = document.getElementById('count-num')
  const board = document.getElementById('board')
  if (!title || !body || !hint || !origin || !accept || !count || !board) return
  const copy = phaseCopy()
  title.textContent = copy.title
  body.textContent = copy.body
  if (state.phase !== 'circle') hint.textContent = ''
  else if (directionHint(state.circleDir) === 'try-clockwise') hint.textContent = say('circleHint')
  else hint.textContent = ''
  origin.textContent = copy.origin
  const blessingLine = document.getElementById('blessing-line')
  const blessing = state.blessing.trim()
  if (blessingLine) {
    const showLine = state.phase === 'seal' && blessing.length > 0
    blessingLine.hidden = !showLine
    blessingLine.textContent = showLine ? blessing : ''
  }
  count.hidden = state.phase !== 'purify'
  accept.hidden = !state.offerAccept
  accept.textContent = say('acceptMark')
  const label = state.phase === 'sigil' ? say('boardSigil') : state.phase === 'circle' ? say('boardCircle') : copy.body
  board.setAttribute('aria-label', label)
  const index = PHASES.indexOf(state.phase)
  screen.querySelectorAll<HTMLElement>('.dot').forEach((dot, dotIndex) => {
    dot.classList.toggle('on', dotIndex === index)
    dot.classList.toggle('done', dotIndex < index)
  })
  syncChrome()
}

function phaseCopy(): { title: string; body: string; origin: string } {
  if (state.phase === 'intention') return { title: say('intentionTitle'), body: say('intentionBody'), origin: '' }
  if (state.phase === 'purify') return { title: say('purifyTitle'), body: say('purifyBody'), origin: '' }
  if (state.phase === 'circle') return { title: say('circleTitle'), body: say('circleBody'), origin: say('circleNote') }
  if (state.phase === 'sigil' && state.sigil) {
    return {
      title: say('sigilTitle'),
      body: say('sigilBody'),
      origin: textOf(state.locale, state.sigil.origin)
    }
  }
  return { title: say('sealTitle'), body: say('sealBody'), origin: '' }
}

function enterPhase(phase: DrawPhase): void {
  clearArms()
  state.phase = phase
  state.offerAccept = false
  chimed = false
  pendingAdvance = false
  if (phase === 'purify') state.purifyStart = performance.now()
  if (phase === 'sigil' && state.sigil) {
    sigilGuide = samplePath(
      toPoints(state.sigil.path.anchors),
      state.sigil.path.closed,
      state.sigil.path.smoothing,
      0.014
    )
  }
  syncDrawChrome()
  const copy = phaseCopy()
  announce(`${copy.title}. ${copy.body}`)
  if (phase === 'intention') {
    arm(1800, () => { if (state.phase === 'intention') enterPhase('purify') })
  } else if (phase === 'purify') {
    arm(3000, () => { if (state.phase === 'purify') enterPhase('circle') })
  } else if (phase === 'seal') {
    playChime('seal')
    vibrate(12)
    arm(1500, () => { if (state.phase === 'seal' && state.screen === 'draw') goToCast() })
  }
}

function currentGuide(): typeof RITUAL_CIRCLE {
  return state.phase === 'circle' ? RITUAL_CIRCLE : sigilGuide
}

function currentStroke(): StrokePoint[] {
  return state.phase === 'circle' ? state.circleStroke : state.sigilStroke
}

function scoreActive(): TraceScore {
  const tolerance = state.phase === 'circle' || !state.sigil ? 0.1 : toleranceFor(state.sigil.difficulty)
  return scoreTrace(currentGuide(), currentStroke(), tolerance)
}

function refreshScore(): void {
  if (state.phase !== 'circle' && state.phase !== 'sigil') return
  const score = scoreActive()
  if (state.phase === 'circle') {
    state.circleScore = score
    state.circleDir = circleDirection(state.circleStroke, CIRCLE_CENTER, 0.5)
    syncDrawChrome()
  } else {
    state.sigilScore = score
  }
  if (state.phase === 'circle' && directionHint(state.circleDir) === 'try-clockwise') {
    announce(say('circleHint'))
  }
  if (score.complete && !chimed) {
    chimed = true
    pendingAdvance = true
    state.offerAccept = false
    playChime(state.phase === 'circle' ? 'circle' : 'trace')
    vibrate(10)
    const quality = say(qualityKey(score.score))
    announce(`${state.phase === 'circle' ? say('circleSealed') : say('traceDone')} ${quality}`)
  }
}

function queueAdvance(): void {
  if (advanceArmed || !pendingAdvance) return
  advanceArmed = true
  arm(480, () => {
    advanceArmed = false
    if (!pendingAdvance) return
    pendingAdvance = false
    if (state.phase === 'circle') enterPhase('sigil')
    else if (state.phase === 'sigil') enterPhase('seal')
  })
}

function acceptMark(): void {
  if (state.phase !== 'circle' && state.phase !== 'sigil') return
  if (!chimed) {
    chimed = true
    playChime(state.phase === 'circle' ? 'circle' : 'trace')
    announce(state.phase === 'circle' ? say('circleSealed') : say('traceDone'))
  }
  pendingAdvance = true
  queueAdvance()
}

function pointFromEvent(event: PointerEvent, canvas: HTMLCanvasElement): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect()
  return {
    x: (event.clientX - rect.left) / Math.max(1, rect.width),
    y: (event.clientY - rect.top) / Math.max(1, rect.height)
  }
}

function onDrawDown(event: PointerEvent): void {
  void unlockAudio()
  if (state.phase === 'intention') {
    enterPhase('purify')
    return
  }
  if (state.phase !== 'circle' && state.phase !== 'sigil') return
  const canvas = event.currentTarget
  if (!(canvas instanceof HTMLCanvasElement)) return
  pointerDown = true
  activeStroke = state.phase
  try { canvas.setPointerCapture(event.pointerId) } catch { /* already released */ }
  const point = pointFromEvent(event, canvas)
  const stroke = currentStroke()
  stroke.push({ ...point, breakBefore: stroke.length > 0 })
  spawnEmber(point.x, point.y)
  refreshScore()
}

function onDrawMove(event: PointerEvent): void {
  if (!pointerDown || !activeStroke || state.phase !== activeStroke) return
  const canvas = event.currentTarget
  if (!(canvas instanceof HTMLCanvasElement)) return
  const events = event.getCoalescedEvents?.() ?? [event]
  const stroke = currentStroke()
  for (const sample of events) {
    const point = pointFromEvent(sample, canvas)
    stroke.push(point)
    spawnEmber(point.x, point.y)
  }
  refreshScore()
}

function onDrawUp(): void {
  const phase = activeStroke
  pointerDown = false
  activeStroke = null
  if (!phase || state.phase !== phase) return
  refreshScore()
  if (pendingAdvance) {
    queueAdvance()
    state.offerAccept = false
    syncDrawChrome()
    return
  }
  const guide = phase === 'circle' ? RITUAL_CIRCLE : sigilGuide
  const stroke = phase === 'circle' ? state.circleStroke : state.sigilStroke
  state.offerAccept = attemptEnough(stroke, guide)
  syncDrawChrome()
}

function goToCast(): void {
  state.screen = 'cast'
  state.castMode = 'aim'
  state.letGoRevealed = false
  state.status = ''
  exportResult = null
  exportPending = false
  revealStarted = false
  flickSamples = []
  if (shareObjectUrl) {
    URL.revokeObjectURL(shareObjectUrl)
    shareObjectUrl = null
  }
  mount()
  announce(say('castBody'))
}

function mountCast(screen: HTMLElement): void {
  screen.dataset.cast = state.castMode
  screen.innerHTML = `<section class="cast">
    <h1>${esc(say('castTitle'))}</h1>
    <p id="cast-help" class="phase-copy"></p>
    <div class="board-wrap"><canvas id="board" class="board"></canvas><div class="holo-brackets" aria-hidden="true"></div></div>
    <p id="blessing-line" class="blessing-line" hidden></p>
    <p id="cast-status" class="status" role="status"></p>
    <div class="actions">
      <button id="let-go" class="text-btn cast-alt" type="button"></button>
      <button id="share" class="primary" type="button" hidden></button>
      <button id="download" class="secondary" type="button" hidden></button>
      <button id="copy" class="secondary" type="button" hidden></button>
      <button id="again" class="text-btn" type="button" hidden></button>
    </div>
    <p class="disclaimer">${esc(say('disclaimer'))}</p>
  </section>`
  const board = document.getElementById('board') as HTMLCanvasElement
  board.addEventListener('pointerdown', onCastDown)
  board.addEventListener('pointermove', onCastMove)
  board.addEventListener('pointerup', onCastUp)
  board.addEventListener('pointercancel', onCastUp)
  document.getElementById('let-go')?.addEventListener('click', () => beginCast())
  document.getElementById('share')?.addEventListener('click', () => { void onShare() })
  document.getElementById('download')?.addEventListener('click', () => {
    if (!exportResult) return
    downloadBlob(exportResult.blob, exportResult.filename)
  })
  document.getElementById('copy')?.addEventListener('click', async () => {
    const ok = await copyText(shareText())
    const button = document.getElementById('copy')
    if (button && ok) button.textContent = say('copied')
  })
  document.getElementById('again')?.addEventListener('click', () => beginAgain())
  syncCastChrome()
}

function syncCastChrome(): void {
  const screen = document.getElementById('screen')
  if (!screen || state.screen !== 'cast') return
  screen.dataset.cast = state.castMode
  if (exportResult) screen.dataset.exportKind = exportResult.kind
  const help = document.getElementById('cast-help')
  const status = document.getElementById('cast-status')
  const board = document.getElementById('board')
  const letGo = document.getElementById('let-go') as HTMLButtonElement | null
  const share = document.getElementById('share') as HTMLButtonElement | null
  const download = document.getElementById('download') as HTMLButtonElement | null
  const copy = document.getElementById('copy') as HTMLButtonElement | null
  const again = document.getElementById('again') as HTMLButtonElement | null
  if (!help || !status || !board || !letGo || !share || !download || !copy || !again) return
  const finished = state.castMode === 'done'
  help.textContent = state.castMode === 'aim' ? say('castBody') : state.castMode === 'flying' ? say('preparing') : ''
  const blessingLine = document.getElementById('blessing-line')
  const blessing = state.blessing.trim()
  if (blessingLine) {
    blessingLine.hidden = blessing.length === 0
    blessingLine.textContent = blessing
  }
  status.textContent = state.status
  board.setAttribute('aria-label', say('boardCast'))
  letGo.hidden = state.castMode !== 'aim'
  letGo.classList.toggle('revealed', state.letGoRevealed)
  letGo.textContent = say('letItGo')
  share.hidden = !finished || !exportResult
  download.hidden = !finished || !exportResult
  copy.hidden = !finished
  again.hidden = !finished
  share.textContent = say('share')
  download.textContent = say('download')
  if (copy.textContent !== say('copied')) copy.textContent = say('copy')
  again.textContent = say('beginAgain')
  syncChrome()
}

function castSamples(): FlickSample[] {
  return flickSamples
}

function onCastDown(event: PointerEvent): void {
  if (state.castMode !== 'aim') return
  void unlockAudio()
  const canvas = event.currentTarget
  if (!(canvas instanceof HTMLCanvasElement)) return
  try { canvas.setPointerCapture(event.pointerId) } catch { /* ignore */ }
  const rect = canvas.getBoundingClientRect()
  flickSamples = [{
    x: event.clientX - rect.left,
    y: event.clientY - rect.top,
    t: event.timeStamp
  }]
}

function onCastMove(event: PointerEvent): void {
  if (state.castMode !== 'aim' || flickSamples.length === 0) return
  const canvas = event.currentTarget
  if (!(canvas instanceof HTMLCanvasElement)) return
  const rect = canvas.getBoundingClientRect()
  const events = event.getCoalescedEvents?.() ?? [event]
  for (const sample of events) {
    flickSamples.push({
      x: sample.clientX - rect.left,
      y: sample.clientY - rect.top,
      t: sample.timeStamp
    })
  }
}

function onCastUp(): void {
  if (state.castMode !== 'aim' || flickSamples.length === 0) return
  const result = detectFlick(castSamples(), DEFAULT_FLICK)
  flickSamples = []
  if (result.ok) beginCast()
  else {
    state.letGoRevealed = true
    state.status = say('flickFail')
    announce(state.status)
    syncCastChrome()
  }
}

function videoPayload(): VideoCast {
  const guide = sigilGuide.length > 1
    ? sigilGuide
    : samplePath(
      toPoints(state.sigil?.path.anchors ?? [[0.5, 0.8], [0.5, 0.2]]),
      Boolean(state.sigil?.path.closed),
      state.sigil?.path.smoothing ?? 0,
      0.014
    )
  return {
    sigil: guide,
    color: state.sigil?.color ?? '#e9fbff',
    glow: state.sigil?.glow ?? '#39f0e0',
    score: state.sigilScore?.score ?? state.circleScore?.score ?? 0.45,
    title: say('appTitle'),
    forLine: fill(say('forLine'), { name: state.name.trim() }),
    blessing: state.blessing.trim(),
    disclaimer: say('disclaimer')
  }
}

function beginCast(): void {
  if (state.castMode !== 'aim' || !state.sigil) return
  state.castMode = 'flying'
  state.status = ''
  castStartedAt = performance.now()
  revealStarted = false
  exportPending = true
  exportResult = null
  const token = ++castToken
  playWhoosh()
  vibrate([16, 28, 22])
  syncCastChrome()
  const payload = videoPayload()
  void exportCast(payload).then((result) => {
    if (token !== castToken) return
    exportResult = result
    exportPending = false
  }).catch(() => {
    if (token !== castToken) return
    exportResult = null
    exportPending = false
  })
}

async function revealShare(): Promise<void> {
  const token = castToken
  while (exportPending) {
    await new Promise((resolve) => window.setTimeout(resolve, 40))
    if (token !== castToken) return
  }
  if (state.castMode !== 'flying') return
  state.castMode = 'done'
  if (!exportResult) {
    state.status = say('exportFailed')
    announce(state.status)
    syncCastChrome()
    return
  }
  const file = new File([exportResult.blob], exportResult.filename, { type: exportResult.mime })
  const outcome = await shareFile(file, say('appTitle'), shareText())
  if (token !== castToken) return
  if (outcome === 'shared') state.status = say('shareDone')
  else if (outcome === 'cancelled') state.status = say('shareCancelled')
  else if (outcome === 'unsupported') {
    downloadBlob(exportResult.blob, exportResult.filename)
    await copyText(shareText())
    state.status = exportResult.kind === 'png' ? `${say('exportPicture')} ${say('savedFallback')}` : say('savedFallback')
  } else if (exportResult.kind === 'png') state.status = say('exportPicture')
  else state.status = say('shareReady')
  announce(state.status)
  syncCastChrome()
}

async function onShare(): Promise<void> {
  if (!exportResult) return
  const file = new File([exportResult.blob], exportResult.filename, { type: exportResult.mime })
  const outcome = await shareFile(file, say('appTitle'), shareText())
  if (outcome === 'shared') state.status = say('shareDone')
  else if (outcome === 'cancelled') state.status = say('shareCancelled')
  else {
    downloadBlob(exportResult.blob, exportResult.filename)
    await copyText(shareText())
    state.status = say('savedFallback')
  }
  announce(state.status)
  syncCastChrome()
}

function beginAgain(): void {
  clearArms()
  castToken += 1
  exportPending = false
  exportResult = null
  state.sigil = null
  state.name = ''
  state.blessing = ''
  state.circleStroke = []
  state.sigilStroke = []
  state.screen = 'choose'
  state.castMode = 'aim'
  state.status = ''
  clearEmbers()
  mount()
}

function fitBoard(canvas: HTMLCanvasElement): { width: number; height: number } | null {
  const wrap = canvas.parentElement
  if (!wrap) return null
  const size = Math.max(1, Math.floor(Math.min(wrap.clientWidth, wrap.clientHeight)))
  canvas.style.width = `${size}px`
  canvas.style.height = `${size}px`
  const frame = wrap.querySelector('.holo-brackets')
  if (frame instanceof HTMLElement) {
    frame.style.width = `${size}px`
    frame.style.height = `${size}px`
  }
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const pixels = Math.max(1, Math.round(size * dpr))
  if (canvas.width !== pixels || canvas.height !== pixels) {
    canvas.width = pixels
    canvas.height = pixels
  }
  return { width: canvas.width, height: canvas.height }
}

function paintBoard(now: number): void {
  const canvas = document.getElementById('board') as HTMLCanvasElement | null
  if (!canvas) return
  const size = fitBoard(canvas)
  const ctx = canvas.getContext('2d')
  if (!size || !ctx) return
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  if (state.screen === 'draw') paintDraw(ctx, size.width, size.height, now)
  else if (state.screen === 'cast') paintCast(ctx, size.width, size.height, now)
}

function paintDraw(ctx: CanvasRenderingContext2D, width: number, height: number, now: number): void {
  if (state.phase === 'intention') {
    drawIntention(ctx, width, height, now)
    return
  }
  if (state.phase === 'purify') {
    drawPurify(ctx, width, height, now - state.purifyStart)
    const left = Math.max(1, Math.ceil((3000 - (now - state.purifyStart)) / 1000))
    const count = document.getElementById('count-num')
    if (count && count.textContent !== String(left)) count.textContent = String(left)
    return
  }
  ctx.clearRect(0, 0, width, height)
  drawVelvet(ctx, width, height)
  drawCircuitFrame(ctx, width, height, now)
  drawMetalRing(ctx, width / 2, height / 2, width * 0.36, Math.max(2, width * 0.012))
  drawOpeningCircle(ctx, width / 2, height / 2, width * 0.36, 0, 'rgba(57, 240, 224, 0.4)', Math.max(1.5, width * 0.006))
  if (state.phase === 'seal' || (state.phase === 'sigil' && state.sigilScore?.complete)) {
    drawAuraRing(ctx, width / 2, height / 2, width * 0.4, now, state.sigil?.glow ?? '#39f0e0')
  }
  if (state.phase === 'circle' || state.phase === 'seal') {
    drawGuide(ctx, width, height, RITUAL_CIRCLE, '#7af6ff', 0.38, true)
    drawQuarters(ctx, width, height, 0.36)
  }
  const circleScore = state.circleScore?.score ?? 0.35
  if (state.circleScore) {
    drawCovered(ctx, width, height, RITUAL_CIRCLE, state.circleScore.mask, '#39f0e0', circleScore, true)
  }
  drawFingerLight(ctx, width, height, state.circleStroke, '#d7fff8', '#39f0e0', circleScore, now, false, 'glow')
  drawInk(ctx, width, height, state.circleStroke, '#d7fff8', circleScore)
  drawFingerLight(ctx, width, height, state.circleStroke, '#d7fff8', '#39f0e0', circleScore, now, false, 'tip')
  if ((state.phase === 'sigil' || state.phase === 'seal') && sigilGuide.length > 1) {
    const score = state.sigilScore?.score ?? 0.35
    const sigilColor = state.sigil?.color ?? '#e9fbff'
    const sigilGlow = state.sigil?.glow ?? '#39f0e0'
    drawGuide(ctx, width, height, sigilGuide, sigilGlow, 0.42, Boolean(state.sigil?.path.closed))
    if (state.sigilScore) {
      drawCovered(
        ctx,
        width,
        height,
        sigilGuide,
        state.sigilScore.mask,
        sigilColor,
        score,
        Boolean(state.sigil?.path.closed)
      )
    }
    drawFingerLight(ctx, width, height, state.sigilStroke, sigilColor, sigilGlow, score, now, true, 'glow')
    drawInk(ctx, width, height, state.sigilStroke, sigilColor, score)
    drawFingerLight(ctx, width, height, state.sigilStroke, sigilColor, sigilGlow, score, now, true, 'tip')
  }
  if (state.phase === 'seal' && state.sigil) {
    drawGuide(ctx, width, height, sigilGuide, state.sigil.color, 0.95, state.sigil.path.closed)
  }
  drawEmbers(ctx, width, height)
}

function paintCast(ctx: CanvasRenderingContext2D, width: number, height: number, now: number): void {
  if (!state.sigil) return
  const guide = sigilGuide.length > 1
    ? sigilGuide
    : samplePath(toPoints(state.sigil.path.anchors), state.sigil.path.closed, state.sigil.path.smoothing, 0.014)
  let time: number | null = null
  if (state.castMode !== 'aim') {
    time = Math.min(1, (now - castStartedAt) / 6500)
    if (time >= 1 && !revealStarted && state.castMode === 'flying') {
      revealStarted = true
      void revealShare()
    }
  }
  drawCastBoard(ctx, width, height, time, {
    sigil: guide,
    color: state.sigil.color,
    glow: state.sigil.glow,
    score: state.sigilScore?.score ?? 0.55
  }, now)
}

function paintMotes(now: number): void {
  const canvas = document.getElementById('motes') as HTMLCanvasElement | null
  if (!canvas) return
  const width = Math.max(1, window.innerWidth)
  const height = Math.max(1, window.innerHeight)
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width
    canvas.height = height
  }
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  drawMotes(ctx, width, height, now)
}

function frame(now: number): void {
  paintMotes(now)
  paintBoard(now)
  requestAnimationFrame(frame)
}

export function startApp(): void {
  state.locale = detectLocale(navigator.language)
  document.getElementById('back')?.addEventListener('click', () => {
    clearArms()
    pointerDown = false
    activeStroke = null
    if (state.screen === 'target') {
      state.screen = 'choose'
      mount()
    } else if (state.screen === 'draw' && state.phase !== 'seal') {
      state.screen = 'target'
      mount()
    } else if (state.screen === 'cast' && state.castMode === 'aim') {
      state.screen = 'draw'
      state.phase = 'sigil'
      chimed = true
      pendingAdvance = false
      state.offerAccept = true
      mount()
    }
  })
  document.getElementById('lang')?.addEventListener('click', () => {
    state.locale = otherLocale(state.locale)
    if (state.screen === 'draw') {
      syncDrawChrome()
    } else if (state.screen === 'cast') {
      syncCastChrome()
    } else {
      mount()
    }
    syncChrome()
  })
  document.getElementById('mute')?.addEventListener('click', () => {
    toggleMuted()
    void unlockAudio()
    syncChrome()
  })
  document.body.addEventListener('pointerdown', () => { void unlockAudio() })
  mount()
  requestAnimationFrame(frame)
}
