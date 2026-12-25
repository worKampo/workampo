import { languageSelect } from '../_shared/language-select'
import { sitePath } from './site.page'

// The site's only script: it asks nothing of the server. Without it the page reads whole.
const COPIED_MS = 2000

languageSelect(sitePath(window.location.pathname))

const copy = document.querySelector<HTMLButtonElement>('[data-copy-link]')
const status = copy?.parentElement?.querySelector('[role="status"]')
copy?.addEventListener('click', async () => {
  if (!status) return
  const address = `${window.location.origin}${window.location.pathname}`
  try {
    await navigator.clipboard.writeText(address)
  } catch {
    // It stays on the page, with the address to select by hand.
    status.textContent = `${copy.dataset.refused} ${address}`
    return
  }
  status.textContent = copy.dataset.copied ?? ''
  setTimeout(() => {
    status.textContent = ''
  }, COPIED_MS)
})
