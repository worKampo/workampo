// docs/design/components.md, "Drawer": where the focus goes when it opens, and the dialogs inside it kept
// above it in the top layer.
const FIELD =
  'input:not([type="hidden"]):not(:disabled), textarea:not(:disabled), select:not(:disabled), [contenteditable]'
const CONTROL = `${FIELD}, button:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])`

// As the mockup: the body's first field, else its first control, else the footer's; never the head's tools,
// which showModal would pick first. One that is not rendered refuses the focus: the next one gets it.
export function focusFirst(dialog: HTMLDialogElement) {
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
      if (document.activeElement === element) return
    }
  }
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
