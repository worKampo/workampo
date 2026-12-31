import { type ReactNode, useEffect, useId, useRef, useState } from 'react'
import { Button } from '../../actions/button/button'
import { DeferredTooltip } from '../deferred-tooltip/deferred-tooltip'
import { MenuScope } from '../menu/menu.scope'
import { OverlaysIcons } from '../overlays-icons'

// A modal question that is not an alert: it holds a choice (a picker) and the buttons that answer it. A native
// <dialog>, like the alert dialog of the design system: showModal makes the page inert and traps the focus with
// no injected styles, which the CSP would block. Esc calls `onCancel`, and so does a click outside when it has its × and
// no field, where a stray click must not lose what was typed; the dialog never closes itself. A long body scrolls between
// the title and the buttons, which stay in sight.
const FIELD = 'input:not([type="hidden"]), textarea, select, [contenteditable]'

export function PlainDialog({
  title,
  closeLabel,
  staysOpen = false,
  aside,
  actions,
  onCancel,
  returnFocus,
  children,
}: {
  title: string
  // With it, a × beside the title does what Esc does.
  closeLabel?: string | undefined
  // A click outside never closes it, whatever it holds at the moment (its choices may still be loading).
  staysOpen?: boolean
  // At the other end of the actions: a way to somewhere else, which does not answer the question.
  aside?: ReactNode
  actions: ReactNode
  onCancel: () => void
  // Where the focus goes back when the element that had it on opening is gone (the item of a menu that closed).
  returnFocus?: (() => HTMLElement | null) | undefined
  children: ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  // A picker inside opens in the dialog: what is portalled outside a modal is inert.
  const [host, setHost] = useState<HTMLDialogElement | null>(null)
  const titleId = useId()
  // The title, only in a dialog with its ×.
  const readTitle = useRef<HTMLHeadingElement>(null)
  const pressedOutside = useRef(false)
  const resolveFocus = useRef(returnFocus)
  resolveFocus.current = returnFocus

  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    dialog.current?.showModal()
    // Only to read, it starts at its title: on the ×, whose tooltip would open, the first Esc would close just the tooltip.
    if (!dialog.current?.querySelector(FIELD)) readTitle.current?.focus()

    return () => {
      if (opener?.isConnected && opener !== document.body) opener.focus()
      else resolveFocus.current?.()?.focus()
    }
  }, [])

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the keyboard way out is Esc, the native cancel event
    <dialog
      // Its children fill it, so a press on the element itself is on the backdrop. The click alone does not tell: selecting
      // text from one child to another gives it to the dialog too.
      onMouseDown={(event) => {
        pressedOutside.current = event.target === event.currentTarget
      }}
      onClick={(event) => {
        if (!closeLabel || staysOpen) return
        if (!pressedOutside.current || event.target !== event.currentTarget) return
        if (!event.currentTarget.querySelector(FIELD)) onCancel()
      }}
      ref={(node) => {
        dialog.current = node
        setHost(node)
      }}
      aria-modal="true"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        onCancel()
      }}
      onClose={(event) => {
        if (!event.currentTarget.open) event.currentTarget.showModal()
      }}
      className="mx-0 mt-auto mb-0 h-fit max-h-5/6 w-full max-w-none overflow-y-auto overscroll-contain rounded-t-2xl border-0 bg-surface p-0 text-text shadow-(--shadow-modal) backdrop:bg-scrim sm:m-auto sm:max-w-120 sm:rounded-xl motion-safe:animate-sheet-rise motion-safe:backdrop:animate-fade sm:motion-safe:animate-grow"
    >
      <MenuScope container={host}>
        <div className="sticky top-0 flex items-start justify-between gap-2 bg-surface px-6 pt-6 pb-2">
          <h2
            {...(closeLabel && { ref: readTitle, tabIndex: -1 })}
            id={titleId}
            className="min-w-0 text-base font-semibold text-text outline-none [overflow-wrap:anywhere]"
          >
            {title}
          </h2>
          {closeLabel && (
            <DeferredTooltip content={closeLabel}>
              <Button
                variant="quiet"
                size="icon"
                aria-label={closeLabel}
                onClick={onCancel}
                className="-my-1 -me-2 shrink-0 text-text-1b pointer-coarse:-my-2.5"
              >
                {OverlaysIcons.close}
              </Button>
            </DeferredTooltip>
          )}
        </div>
        <div className="flex flex-col gap-4 px-6 pt-2 pb-4 text-body text-text-1">{children}</div>
        {/* The safe area goes here: as padding of the dialog, which scrolls, the body would show under the buttons. */}
        <div className="sticky bottom-0 border-t border-border bg-surface pb-safe sm:pb-0">
          <div className="flex flex-col gap-2 px-6 py-4 sm:flex-row sm:justify-end">
            {aside && <div className="flex flex-col sm:me-auto">{aside}</div>}
            {actions}
          </div>
        </div>
      </MenuScope>
    </dialog>
  )
}
