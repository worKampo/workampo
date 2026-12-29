import { helpTexts } from '@workampo/core/i18n'
import type { Language } from '@workampo/i18n'

const WORDS_A_MINUTE = 200

/** «Updated 29 Dec 2026 · 4 min»: when the guide last changed and how long it takes to read. */
export function updatedLine({
  lang,
  updated,
  text,
}: {
  lang: Language
  updated: Date
  text: string
}) {
  const date = new Intl.DateTimeFormat(lang, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(updated)
  const minutes = Math.max(1, Math.round(text.split(/\s+/).length / WORDS_A_MINUTE))

  return helpTexts[lang].guide.updated
    .replace('{{date}}', date)
    .replace('{{minutes}}', String(minutes))
}
