import { describe, expect, it } from 'vitest'
import { includedSigils, isPackShown, packs, sigilsForChoose } from './catalog'
import { buildShareText, clampText, detectLocale, t } from './i18n'
import { buildNameSigil, nameToAnchors } from './name-sigil'
import en from './locales/en.json'
import zh from './locales/zh-Hant.json'

const STARTER_IDS = [
  'protection-circle',
  'ogham-cosain',
  'ogham-beannachtai',
  'ogham-saol',
  'rune-wynn'
]

const forbidden = /goetia|solomon|hagalaz|hagall|thurisaz|naudiz|authentic fu|will heal|cures disease/i

function stringsIn(value: unknown, found: string[] = []): string[] {
  if (typeof value === 'string') found.push(value)
  else if (Array.isArray(value)) value.forEach((item) => stringsIn(item, found))
  else if (value && typeof value === 'object') {
    Object.values(value).forEach((item) => stringsIn(item, found))
  }
  return found
}

describe('sigil catalog', () => {
  it('ships five starter sigils and hides future packs', () => {
    const sigils = includedSigils()
    expect(sigils.map((sigil) => sigil.id)).toEqual(STARTER_IDS)
    expect(sigilsForChoose()).toHaveLength(6)
    expect(sigilsForChoose()[5].id).toBe('name-stem')
    expect(isPackShown({ pack: 'future-fu' })).toBe(false)
    expect(packs.some((pack) => pack.id === 'future-fu' && pack.priceModel === 'one-time')).toBe(true)
    expect(packs.find((pack) => pack.id === 'starter')?.priceModel).toBe('free')
  })

  it('keeps each starter path short, in range, and free of harmful material', () => {
    for (const sigil of includedSigils()) {
      expect(sigil.path.anchors.length).toBeGreaterThanOrEqual(2)
      expect(sigil.path.anchors.length).toBeLessThanOrEqual(8)
      expect(sigil.difficulty).toBeGreaterThanOrEqual(0)
      expect(sigil.difficulty).toBeLessThanOrEqual(1)
      expect(sigil.color).toMatch(/^#[0-9A-Fa-f]{6}$/)
      expect(sigil.glow).toMatch(/^#[0-9A-Fa-f]{6}$/)
      expect(['bell', 'chime']).toContain(sigil.sound)
      for (const [x, y] of sigil.path.anchors) {
        expect(x).toBeGreaterThanOrEqual(0)
        expect(x).toBeLessThanOrEqual(1)
        expect(y).toBeGreaterThanOrEqual(0)
        expect(y).toBeLessThanOrEqual(1)
      }
      for (const text of stringsIn(sigil)) {
        expect(text).not.toMatch(forbidden)
      }
    }
  })
})

describe('language', () => {
  it('uses Traditional Chinese for Chinese browsers and English otherwise', () => {
    expect(detectLocale('zh-TW')).toBe('zh-Hant')
    expect(detectLocale('zh-Hant')).toBe('zh-Hant')
    expect(detectLocale('zh-CN')).toBe('zh-Hant')
    expect(detectLocale('en-US')).toBe('en')
    expect(detectLocale(undefined)).toBe('en')
  })

  it('keeps the same message keys and the required disclaimer', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(zh).sort())
    expect(t('en', 'disclaimer')).toBe('A symbol of care, not a medical treatment.')
    expect(t('zh-Hant', 'disclaimer').length).toBeGreaterThan(0)
    for (const key of ['preset1', 'preset2', 'preset3'] as const) {
      expect(Array.from(t('en', key)).length).toBeLessThanOrEqual(60)
      expect(Array.from(t('zh-Hant', key)).length).toBeLessThanOrEqual(60)
      expect(t('en', key)).not.toMatch(forbidden)
      expect(t('zh-Hant', key)).not.toMatch(forbidden)
    }
  })

  it('builds a share note with the name, the blessing, and the disclaimer', () => {
    const text = buildShareText('en', 'Mei', 'May care surround you tonight.')
    expect(text).toContain('For Mei')
    expect(text).toContain('May care surround you tonight.')
    expect(text).toContain('A symbol of care, not a medical treatment.')
    expect(buildShareText('zh-Hant', '美玲', '')).not.toContain('May care')
  })

  it('limits a blessing to 60 characters', () => {
    expect(Array.from(clampText('願'.repeat(80), 60)).length).toBe(60)
    expect(clampText('short', 60)).toBe('short')
  })
})

describe('name sigil', () => {
  it('turns a name into a notched stem and leaves a bare stem when there are no letters', () => {
    const mei = nameToAnchors('Mei')
    expect(mei.some((point) => point.x > 0.53)).toBe(true)
    expect(mei[0].y).toBeGreaterThan(mei[mei.length - 1].y)
    const empty = nameToAnchors('   ')
    expect(empty).toHaveLength(2)
    expect(empty.every((point) => point.x === 0.5)).toBe(true)
  })

  it('gives a Chinese name its own notch pattern', () => {
    const anchors = nameToAnchors('美玲')
    expect(anchors.length).toBeGreaterThan(2)
    expect(buildNameSigil('美玲').name.en).toBe('美玲')
    expect(buildNameSigil('', true).name['zh-Hant']).toBe('對方的名字')
  })

  it('is stable for the same name', () => {
    expect(nameToAnchors('Aoife')).toEqual(nameToAnchors('Aoife'))
  })
})
