import { type FocusEvent, useEffect, useRef } from 'react'

// The focus goes toward a question opened over the field («¿Descartar los cambios?»): a dialog that does not hold
// the field. Leaving it so keeps the text to ask.
export function leavesToQuestion(event: FocusEvent<HTMLElement>) {
  const to = event.relatedTarget
  const over = to instanceof Element ? to.closest('dialog, [role="alertdialog"]') : null
  return over !== null && !over.contains(event.currentTarget)
}

// False once the field is gone (the drawer was discarded): a retry that waits for an answer must not save then.
export function useMounted() {
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  return mounted
}

// What a text is compared and saved as: trimmed, and with the spaces inside collapsed to one unless the datum keeps them.
export const normalizer = (keepSpaces: boolean) => (value: string) =>
  keepSpaces ? value.trim() : value.trim().replace(/\s+/g, ' ')
