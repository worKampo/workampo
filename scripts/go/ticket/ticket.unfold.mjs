// What is in sight of a comment on GitHub: its text without what is folded, small or commented out.
const FOLDS = [
  ['<details>', '</details>'],
  ['<sub>', '</sub>'],
  ['<!--', '-->'],
]

// Where what opens at `start` ends, or -1. One with another of its kind inside waits for the next round.
function foldEnd(lower, start) {
  const [open, close] = FOLDS.find(([tag]) => lower.startsWith(tag, start)) ?? []
  if (!open) return -1
  const inside = start + open.length
  const end = lower.indexOf(close, inside)
  if (end < 0) return -1
  const isOuter = open === '<details>' && lower.slice(inside, end).includes(open)
  return isOuter ? -1 : end + close.length
}

/**
 * What is folded can have more folded inside. The space keeps what was around from joining into a
 * new tag, which would hide words that are in sight.
 */
export function unfold(text) {
  // Only A-Z, so that each position is the same in both texts.
  const lower = text.replace(/[A-Z]/g, (letter) => letter.toLowerCase())
  const kept = []
  let from = 0
  for (let at = lower.indexOf('<'); at >= 0; at = lower.indexOf('<', Math.max(at + 1, from))) {
    const end = foldEnd(lower, at)
    if (end < 0) continue
    kept.push(text.slice(from, at))
    from = end
  }
  return kept.length ? unfold([...kept, text.slice(from)].join(' ')) : text
}
