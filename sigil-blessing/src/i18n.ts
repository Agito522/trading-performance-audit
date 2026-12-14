import en from './locales/en.json'
import zhHant from './locales/zh-Hant.json'

export type Locale = 'en' | 'zh-Hant'
export type MessageKey = keyof typeof en

const dictionaries: Record<Locale, Record<MessageKey, string>> = {
  en,
  'zh-Hant': zhHant
}

export function detectLocale(language: string | undefined): Locale {
  const value = (language ?? '').toLowerCase()
  if (value.startsWith('zh')) return 'zh-Hant'
  return 'en'
}

export function t(locale: Locale, key: MessageKey): string {
  return dictionaries[locale][key] ?? dictionaries.en[key]
}

export function fill(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? '')
}

export function textOf(locale: Locale, value: { en: string; 'zh-Hant': string }): string {
  return value[locale] || value.en
}

export function htmlLang(locale: Locale): string {
  return locale === 'zh-Hant' ? 'zh-Hant' : 'en'
}

export function otherLocale(locale: Locale): Locale {
  return locale === 'en' ? 'zh-Hant' : 'en'
}

export function clampText(value: string, max: number): string {
  const chars = Array.from(value)
  if (chars.length <= max) return value
  return chars.slice(0, max).join('')
}

export function buildShareText(locale: Locale, name: string, blessing: string): string {
  const lines = [fill(t(locale, 'forLine'), { name: name.trim() })]
  const words = blessing.trim()
  if (words) lines.push(words)
  lines.push(t(locale, 'disclaimer'))
  return lines.join('\n')
}
