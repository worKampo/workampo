import { languageMenu } from '../_shared/language-menu/language-menu.script'

// The landing's only script: it asks nothing of the server. Without it the page reads whole.
const COPIED_MS = 2000
// How much of a section shows before its ear tag swings.
const SEEN_RATIO = 0.55
// How much the page moves before it counts as going the other way.
const TURN_PX = 6
// A loose letter of the title: the way out, the way back, and how much later each one comes back.
const OUT_MS = 240
const BACK_MS = 450
const NEXT_LETTER_MS = 22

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

// Which way the page goes: going back up, the history's screen hides earlier (landing.history.astro).
let from = scrollY
addEventListener(
  'scroll',
  () => {
    if (Math.abs(scrollY - from) <= TURN_PX) return
    document.documentElement.toggleAttribute('data-up', scrollY < from)
    from = scrollY
  },
  { passive: true },
)

// With a mouse, the loose letters of the title scatter again and fall back into line, once each time it enters.
const loose = document.querySelector<HTMLElement>('[data-loose]')
loose?.addEventListener('pointerenter', ({ pointerType }) => {
  if (pointerType !== 'mouse' || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const letters = [...loose.querySelectorAll('i')]
  if (letters.some((letter) => letter.getAnimations().length > 0)) return
  for (const [i, letter] of letters.entries()) scatter(letter, i * NEXT_LETTER_MS)
})

// From its place to where it starts on load (landing.cover.astro), a wait there, and back.
function scatter(letter: HTMLElement, waitMs: number) {
  const style = getComputedStyle(letter)
  const home = { translate: '0 0', rotate: '0deg' }
  const away = {
    translate: `${style.getPropertyValue('--x')} ${style.getPropertyValue('--y')}`,
    rotate: style.getPropertyValue('--turn').trim(),
  }
  const duration = OUT_MS + waitMs + BACK_MS
  letter.animate(
    [
      { ...home, easing: 'ease-out' },
      { ...away, offset: OUT_MS / duration },
      {
        ...away,
        offset: (OUT_MS + waitMs) / duration,
        easing: 'cubic-bezier(0.3, 1.4, 0.5, 1)',
      },
      home,
    ],
    duration,
  )
}
