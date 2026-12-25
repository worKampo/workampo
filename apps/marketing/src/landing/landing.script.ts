import { languageSelect } from '../_shared/language-select'

// The landing's only script: it asks nothing of the server. Without it the page reads whole.
const COPIED_MS = 2000

languageSelect('')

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
