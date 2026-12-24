import { useCallback, useRef, useState } from 'react'

// docs/design/components.md, "Drawer": where the focus goes when it opens, and the dialogs inside it kept
// above it in the top layer.
const FIELD =
  'input:not([type="hidden"]):not(:disabled), textarea:not(:disabled), select:not(:disabled), [contenteditable]'
const CONTROL = `${FIELD}, button:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])`

// The head's close button as it is now: the lazy tooltip may have swapped the one the focus left.
export const closeButton = (dialog: HTMLDialogElement | null) =>
  dialog?.querySelector<HTMLElement>('[data-drawer-close-button]') ?? null

// As the mockup: the body's first field, else its first control, else the footer's; never the head's tools,
// which showModal would pick first. One that is not rendered refuses the focus: the next one gets it.
export function focusFirst(dialog: HTMLDialogElement, type: 'record' | 'form' = 'form') {
  // A record is announced by its title, never a field or a control.
  if (type === 'record') {
    dialog.querySelector<HTMLElement>('[data-drawer-title]')?.focus()
    return
  }
  const body = dialog.querySelector('[data-drawer-body]')
  const foot = dialog.querySelector('[data-drawer-foot]')
  const searches = [
    [body, FIELD],
    [body, CONTROL],
    [foot, CONTROL],
  ] as const
  for (const [scope, selector] of searches) {
    for (const element of scope?.querySelectorAll<HTMLElement>(selector) ?? []) {
      if (element.closest('[hidden], [inert]')) continue
      element.focus()
      if (document.activeElement !== element) continue
      // Text to edit: the caret at the end, nothing selected.
      if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
        try {
          const end = element.value.length
          element.setSelectionRange(end, end)
        } catch {
          // Types with no selection (number, email in some browsers).
        }
      }
      return
    }
  }
}

// To the title of the drawer a piece is in, when what had the focus goes away with the press.
export function focusDrawerTitle(inside: Element) {
  inside
    .closest('[data-drawer-body]')
    ?.parentElement?.querySelector<HTMLElement>('[data-drawer-title]')
    ?.focus()
}

// The top layer paints the last dialog opened above the others. A dialog inside the drawer that opened
// before it (a child's effect runs first) or reopened before it (Chrome closes both together) would lie
// under it, out of reach: opened again, it goes above.
export function raiseInner(dialog: HTMLDialogElement) {
  for (const inner of dialog.querySelectorAll('dialog[open]')) {
    if (!(inner instanceof HTMLDialogElement)) continue
    inner.close()
    inner.showModal()
  }
}

// The dialog's element, also as state: the menus and pickers inside open in it, since what is portalled behind a modal is inert.
export function useDialogHost() {
  const dialog = useRef<HTMLDialogElement | null>(null)
  const [host, setHost] = useState<HTMLDialogElement | null>(null)
  const hostRef = useCallback((node: HTMLDialogElement | null) => {
    dialog.current = node
    setHost(node)
  }, [])

  return { dialog, host, hostRef }
}
