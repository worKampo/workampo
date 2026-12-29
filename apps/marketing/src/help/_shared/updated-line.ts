import { helpTexts } from '@workampo/core/i18n'
import type { Language } from '@workampo/i18n'
import { shortDate } from '../../_shared/short-date'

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
  const minutes = Math.max(1, Math.round(text.split(/\s+/).length / WORDS_A_MINUTE))

  return helpTexts[lang].guide.updated
    .replace('{{date}}', shortDate(lang, updated))
    .replace('{{minutes}}', String(minutes))
}
