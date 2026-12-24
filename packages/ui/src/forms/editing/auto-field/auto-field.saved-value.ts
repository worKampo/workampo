import { type Ref, type RefObject, useImperativeHandle, useState } from 'react'
import type { AutoFieldHandle } from './auto-field.types'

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
  const [pending, setPending] = useState<{ from: string; to: string } | null>(null)
  // Once the screen passes something other than what was there before the save, the screen is right.
  if (pending && value !== pending.from) setPending(null)
  useImperativeHandle(
    handle,
    () => ({
      putBack: () => {
        setPending(null)
        if (isFocusLost()) input.current?.focus()
      },
    }),
    [input],
  )

  return {
    saved: pending ? pending.to : value,
    keep: (to: string) => setPending({ from: value, to }),
  }
}

// Nothing has the focus: what had it is gone, and a modal dialog takes it as the page's body does.
const isFocusLost = () =>
  document.activeElement === null || document.activeElement.matches('body, dialog')
