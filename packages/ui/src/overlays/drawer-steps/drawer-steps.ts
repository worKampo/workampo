import { type RefObject, useEffect, useLayoutEffect } from 'react'

// ↑ ↓ in the drawer's head, and K and J: to the record before or after, without closing. With no `onStep` there is none.
// `at` is the record shown.
type DrawerStep = { label: string; onStep?: () => void }
export type DrawerSteps = { at: string; previous: DrawerStep; next: DrawerStep }

const TYPING = 'input, textarea, select, [contenteditable]'

export function useDrawerSteps(
  steps: DrawerSteps | undefined,
  { dialog, open }: { dialog: RefObject<HTMLDialogElement | null>; open: boolean },
) {
  const previous = steps?.previous.onStep
  const next = steps?.next.onStep
  useEffect(() => {
    if (!open || (!previous && !next)) return
    const press = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return
      const target = event.target instanceof Element ? event.target : null
      if (target?.closest(TYPING)) return
      // In a dialog over this one, or in a person's card, the keys are its own.
      const over = target?.closest('dialog, [role="dialog"]')
      if (over && over !== dialog.current) return
      const step = { k: previous, j: next }[event.key.toLowerCase()]
      if (!step) return
      event.preventDefault()
      step()
    }
    document.addEventListener('keydown', press)

    return () => document.removeEventListener('keydown', press)
  }, [open, previous, next, dialog])

  // What held the focus may be gone, or off, in the record that comes: its title takes it.
  const at = steps?.at
  const ends = `${previous === undefined} ${next === undefined}`
  useLayoutEffect(() => {
    if (!open || at === undefined) return
    const active = document.activeElement
    const lost =
      active === document.body || (active instanceof HTMLButtonElement && active.disabled)
    if (lost) dialog.current?.querySelector<HTMLElement>('[data-drawer-title]')?.focus()
  }, [open, at, ends, dialog])
}
