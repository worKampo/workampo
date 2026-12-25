import { LANGUAGES } from '@workampo/i18n'

// The landing's only script: it asks nothing of the server. Without it the page reads whole.
const COPIED_MS = 2000

const language = document.querySelector<HTMLSelectElement>('[data-language]')
if (language) {
  // Coming back with the browser's arrow restores the option last chosen, not this page's.
  window.addEventListener('pageshow', () => {
    language.value = document.documentElement.lang
  })
  language.addEventListener('change', () => {
    // The address is built from our own list, never from what the page holds.
    const chosen = LANGUAGES.find((code) => code === language.value)
    if (chosen) window.location.assign(`/${chosen}/`)
  })
}

const copy = document.querySelector<HTMLButtonElement>('[data-copy]')
copy?.addEventListener('click', async () => {
  const { copy: address = '', copied = '', label = '' } = copy.dataset
  try {
    await navigator.clipboard.writeText(address)
  } catch {
    // The address is on screen, as a link, to select by hand.
    return
  }
  copy.textContent = copied
  setTimeout(() => {
    copy.textContent = label
  }, COPIED_MS)
})
