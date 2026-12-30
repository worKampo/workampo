import { LEGAL_TEXTS } from '@workampo/core/domain'
import { legalPath } from '../_shared/addresses'
import { languageSelect } from '../_shared/language-select'
import { legalOf, sitePath } from './site.page'

// The site's only script: it asks nothing of the server. Without it the page reads whole.
const COPIED_MS = 2000

languageSelect(sitePath(window.location.pathname))
legalSelect()

for (const copy of document.querySelectorAll<HTMLButtonElement>('[data-copy-link]')) copyLink(copy)

// On a phone, the list of legal texts: it opens the one chosen, in the language of the page.
function legalSelect() {
  const select = document.querySelector<HTMLSelectElement>('[data-legal-text]')
  const current = legalOf(window.location.pathname)
  if (!select || !current) return
  // Coming back with the browser's arrow restores the option last chosen, not this page's.
  window.addEventListener('pageshow', () => {
    select.value = current
  })
  select.addEventListener('change', () => {
    // The address is built from our own list, never from what the page holds.
    const chosen = LEGAL_TEXTS.find((key) => key === select.value)
    if (chosen) window.location.assign(`/${document.documentElement.lang}/${legalPath(chosen)}`)
  })
}

// The page's address or, with a section's button, the section's.
function copyLink(copy: HTMLButtonElement) {
  const status = copy.parentElement?.querySelector('[role="status"]')
  const section = copy.parentElement?.querySelector('h2[id]')?.id
  let clearing: number | undefined
  copy.addEventListener('click', async () => {
    if (!status) return
    const page = `${window.location.origin}${window.location.pathname}`
    const address = section ? `${page}#${section}` : page
    let copied = true
    try {
      await navigator.clipboard.writeText(address)
    } catch {
      copied = false
    }
    // The last copy's notice is the one that stays: an earlier one's timer never clears it. Cleared after the
    // copy, since a second click can come while the first one is still copying.
    clearTimeout(clearing)
    if (!copied) {
      // It stays on the page, with the address to select by hand.
      status.textContent = `${copy.dataset.refused} ${address}`
      return
    }
    status.textContent = copy.dataset.copied ?? ''
    clearing = window.setTimeout(() => {
      status.textContent = ''
    }, COPIED_MS)
  })
}
