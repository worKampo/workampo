import { languageMenu } from '../_shared/language-menu/language-menu.script'

// The landing's only script: it asks nothing of the server. Without it the page reads whole.
const COPIED_MS = 2000
// How much of a section shows before its ear tag swings.
const SEEN_RATIO = 0.55

languageMenu()

const copy = document.querySelector<HTMLButtonElement>('[data-copy]')
let restoring: number | undefined
copy?.addEventListener('click', async () => {
  const { copy: address = '', copied = '', label = '' } = copy.dataset
  try {
    await navigator.clipboard.writeText(address)
  } catch {
    // The address is on screen, as a link, to select by hand.
    return
  }
  // An earlier copy's timer never takes the last one's notice away, two clicks in a row included.
  clearTimeout(restoring)
  copy.textContent = copied
  restoring = window.setTimeout(() => {
    copy.textContent = label
  }, COPIED_MS)
})

// The styles say what moves in a seen section, and nothing does with reduced motion.
const seen = new IntersectionObserver(
  (entries) => {
    for (const { isIntersecting, intersectionRatio, target } of entries) {
      if (!isIntersecting || intersectionRatio < SEEN_RATIO) continue
      target.classList.add('seen')
      seen.unobserve(target)
    }
  },
  { threshold: SEEN_RATIO },
)
for (const section of document.querySelectorAll('.number, .start')) seen.observe(section)
