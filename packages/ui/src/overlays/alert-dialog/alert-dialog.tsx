import { type ReactNode, useEffect, useId, useRef } from 'react'

// docs/design/components.md, "Dialog": 480 centred over the scrim; a bottom sheet on phone. A native
// modal <dialog>: showModal makes the page inert and traps the focus with no injected styles, which the
// CSP would block. The dialog never closes itself: only the caller changes `open`. With no `onCancel`
// (the new-version notice) Esc and the scrim do nothing; with one, Esc calls it and so does a click on
// the scrim unless the dialog holds a field, where a stray click must not lose what was typed.
const FIELD = 'input:not([type="hidden"]), textarea, select, [contenteditable]'

export function AlertDialog({
  open,
  title,
  description,
  actions,
  onCancel,
  returnFocus,
  notice,
  children,
}: {
  open: boolean
  title: string
  description: string
  actions: ReactNode
  onCancel?: () => void
  // Where the focus goes back when the element that had it on opening is gone (a trigger swapped for an equal one).
  returnFocus?: (() => HTMLElement | null) | undefined
  // A banner between the text and the buttons (a check that failed), with the dialog's own padding.
  notice?: ReactNode
  // Its fields (a reason, the word that confirms), with the same padding.
  children?: ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const actionsRef = useRef<HTMLDivElement>(null)
  const resolveFocus = useRef(returnFocus)
  resolveFocus.current = returnFocus
  const titleId = useId()
  const descriptionId = useId()

  useEffect(() => {
    if (!open) return

    // Unmounting removes the dialog without close(), so the browser would not give the focus back.
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    dialog.current?.showModal()
    actionsRef.current?.querySelector<HTMLElement>('button, a[href]')?.focus()

    return () => {
      if (opener?.isConnected) opener.focus()
      else resolveFocus.current?.()?.focus()
    }
  }, [open])

  if (!open) return null

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the keyboard way out is Esc, the native cancel event
    <dialog
      ref={dialog}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={(event) => {
        event.preventDefault()
        onCancel?.()
      }}
      // The dialog has no padding and its children fill it, so a click targeting the element itself is
      // a click on the backdrop.
      onClick={(event) => {
        if (!onCancel || event.target !== event.currentTarget) return
        if (event.currentTarget.querySelector(FIELD)) return
        onCancel()
      }}
      // Chrome closes anyway on a repeated Esc without user activation; it reopens at once.
      onClose={(event) => {
        if (!event.currentTarget.open) event.currentTarget.showModal()
      }}
      className="mx-0 mt-auto mb-0 h-fit max-h-dvh w-full overflow-y-auto overscroll-contain max-w-none rounded-t-2xl border-0 bg-surface p-0 pb-safe text-text shadow-(--shadow-modal) backdrop:bg-scrim sm:m-auto sm:max-w-120 sm:rounded-xl sm:pb-0 motion-safe:animate-sheet-rise motion-safe:backdrop:animate-fade sm:motion-safe:animate-grow"
    >
      <h2
        id={titleId}
        className="px-6 pt-6 text-base font-semibold text-text [overflow-wrap:anywhere]"
      >
        {title}
      </h2>
      <p id={descriptionId} className="px-6 pt-4 pb-6 text-body text-text-1">
        {description}
      </p>
      {notice && <div className="px-6 pb-4">{notice}</div>}
      {children && <div className="px-6 pb-6">{children}</div>}
      <div
        ref={actionsRef}
        className="flex flex-col gap-2 border-t border-border px-6 py-4 sm:flex-row sm:justify-end"
      >
        {actions}
      </div>
    </dialog>
  )
}
