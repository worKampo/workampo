import { type Ref, type RefObject, useImperativeHandle, useRef, useState } from 'react'
import type { AutoFieldHandle } from '../auto-field/auto-field.types'

// What the field shows as saved: what the screen passes or, from a save until the screen passes it back, what was saved.
export function useSavedValue({
  value,
  handle,
  input,
}: {
  value: string
  handle: Ref<AutoFieldHandle> | undefined
  input: RefObject<HTMLInputElement | null>
}) {
  // What was saved when the edit began: the screen may pass another value while it lasts.
  const base = useRef<string | null>(null)
  // The same for the save under way, which goes on when Esc ends its edit or another one begins.
  const sending = useRef<string | null>(null)
  // The last save: what there was, which is what undoing it leaves, and what it put.
  const last = useRef<{ from: string; to: string } | null>(null)
  const [pending, setPending] = useState<{ from: string; to: string } | null>(null)
  // Once the screen passes something other than what was there before the save, the screen is right.
  if (pending && value !== pending.from) setPending(null)
  useImperativeHandle(
    handle,
    () => ({
      editedFrom: () => sending.current ?? base.current,
      putBack: () => {
        setPending(null)
        // An edit begun on what is now undone begins at what the undo leaves: with nothing to compare, it would be
        // saved over someone else's change without a word.
        for (const began of [base, sending]) {
          if (last.current && began.current === last.current.to) began.current = last.current.from
        }
        if (isFocusLost()) input.current?.focus()
      },
    }),
    [input],
  )

  return {
    base,
    sending,
    last,
    saved: pending ? pending.to : value,
    keep: (to: string) => setPending({ from: value, to }),
  }
}

// Nothing has the focus: what had it is gone, and a modal dialog takes it as the page's body does.
const isFocusLost = () =>
  document.activeElement === null || document.activeElement.matches('body, dialog')
