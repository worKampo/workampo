import { useCallback, useEffect, useState } from 'react'

export type Message = {
  tone: 'success' | 'error'
  text: string
  action?: { label: string; onAction: () => void }
}
export type Shown = Message & { id: number }

// One with something to press stays long enough to reach it.
const SHORT_MS = 4000
const LONG_MS = 8000

// The lifecycle of the toast shown: one at a time, a new one replaces it.
// Pointer and focus hold it; Esc closes it.
// shortcut: after a hold the whole time runs again, not what was left of it; change it if a toast needs to be read slowly.
export function useToastLifecycle() {
  const [shown, setShown] = useState<Shown | undefined>()
  // Pointer and focus hold the toast separately: it goes only when neither is on it.
  const [pointerOn, setPointerOn] = useState(false)
  const [focusOn, setFocusOn] = useState(false)
  const held = pointerOn || focusOn
  // The hold belongs to the toast shown, so a new one or none starts from nothing.
  const reset = useCallback((next: (previous: Shown | undefined) => Shown | undefined) => {
    setPointerOn(false)
    setFocusOn(false)
    setShown(next)
  }, [])
  const show = useCallback(
    (message: Message) => reset((previous) => ({ ...message, id: (previous?.id ?? 0) + 1 })),
    [reset],
  )
  const hide = useCallback(() => reset(() => undefined), [reset])

  const id = shown?.id
  const shownMs = shown?.tone === 'success' && !shown.action ? SHORT_MS : LONG_MS
  useEffect(() => {
    if (id === undefined || held) return
    const timer = setTimeout(hide, shownMs)
    return () => clearTimeout(timer)
  }, [id, shownMs, held, hide])

  useEffect(() => {
    if (id === undefined) return
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape') hide()
    }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [id, hide])

  return { shown, show, hide, setPointerOn, setFocusOn }
}
