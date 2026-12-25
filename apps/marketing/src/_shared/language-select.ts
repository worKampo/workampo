import { LANGUAGES } from '@workampo/i18n'
import type { PagePath } from './addresses'

/** The header's language select opens the same page in the language chosen. */
export function languageSelect(path: PagePath) {
  const select = document.querySelector<HTMLSelectElement>('[data-language]')
  if (!select) return
  // Coming back with the browser's arrow restores the option last chosen, not this page's.
  window.addEventListener('pageshow', () => {
    select.value = document.documentElement.lang
  })
  select.addEventListener('change', () => {
    // The address is built from our own lists, never from what the page holds.
    const chosen = LANGUAGES.find((code) => code === select.value)
    if (chosen) window.location.assign(`/${chosen}/${path}`)
  })
}
