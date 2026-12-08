import type { KeyboardEvent } from 'react'

// ← → move inside the segments of the same group, wrapping; ↑ ↓ go through every option one by one, as the
// menu's lines (Radix moves focus on a timer, so it is done here to stay in step with the key).
export function moveInRow(event: KeyboardEvent<HTMLElement>) {
  const here = event.currentTarget
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    const segments = [...(here.parentElement?.children ?? [])] as HTMLElement[]
    const next = segments.indexOf(here) + (event.key === 'ArrowRight' ? 1 : -1)
    event.preventDefault()
    segments[(next + segments.length) % segments.length]?.focus()
  } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    // `here` may be busy (disabled): find it among all the items, then step to the next enabled one.
    const items = [
      ...(here
        .closest('[role="menu"]')
        ?.querySelectorAll<HTMLElement>('[role="menuitem"], [role="menuitemradio"]') ?? []),
    ]
    const step = event.key === 'ArrowDown' ? 1 : -1
    let next = items.indexOf(here) + step
    while (items[next]?.hasAttribute('data-disabled')) next += step
    event.preventDefault()
    items[next]?.focus()
  }
}
