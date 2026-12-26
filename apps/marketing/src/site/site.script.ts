import { languageSelect } from '../_shared/language-select'
import { sitePath } from './site.page'

// The site's only script: it asks nothing of the server. Without it the page reads whole.
const COPIED_MS = 2000

languageSelect(sitePath(window.location.pathname))

const copy = document.querySelector<HTMLButtonElement>('[data-copy-link]')
const status = copy?.parentElement?.querySelector('[role="status"]')
let clearing: number | undefined
copy?.addEventListener('click', async () => {
  if (!status) return
  const address = `${window.location.origin}${window.location.pathname}`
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
