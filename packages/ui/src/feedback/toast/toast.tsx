import { type ComponentProps, type ReactNode, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { cx } from '../../_shared/cx'
import { FeedbackIcons } from '../feedback-icons'

// The icon takes the tone of the opposite theme (the -inverted tokens): the surface is inverted, ink on a light page.
const TONES = {
  success: { role: 'status', icon: 'text-pos-inverted', glyph: FeedbackIcons.toastSuccess },
  error: { role: 'alert', icon: 'text-neg-inverted', glyph: FeedbackIcons.toastError },
  // Neither a result nor an alarm: something the page offers (the new version, ticket 313). It takes the ink
  // of the text, the reload glyph, and no role of its own: its owner puts it inside a status that is always there.
  info: { role: 'none', icon: 'text-bg', glyph: FeedbackIcons.toastInfo },
} as const

// The open modal dialog, if any (the side menu on a phone): what is outside it is inert, so a toast
// mounted outside would not be announced nor could its close button be used.
function modalDialog() {
  try {
    return document.querySelector('dialog:modal')
  } catch {
    return null // A browser or jsdom with no :modal.
  }
}

// Follows the open modal: the toast goes into it while it is open and back to the page when it closes
// (the side menu closes with the toast still showing).
function useModalHost() {
  const [host, setHost] = useState(modalDialog)

  useEffect(() => {
    const update = () => setHost(modalDialog())
    const observer = new MutationObserver(update)
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['open'],
    })
    update()
    return () => observer.disconnect()
  }, [])

  return host
}

// docs/design/components.md, "Inverted surfaces". A popover, so it sits in the top layer, above the modal side
// menu too; where the browser has no popover API it is a fixed element. Role status or alert announces it
// without moving the focus. The error has a close button; the owner closes the success itself, and the info one stays until its action is taken.
export function Toast({
  tone,
  closeLabel,
  onClose,
  action,
  className,
  children,
  ...props
}: Omit<ComponentProps<'div'>, 'role'> & {
  action?: { label: string; onAction: () => void } | undefined
  children: ReactNode
} & (
    | { tone: 'success' | 'info'; closeLabel?: string; onClose?: () => void }
    | { tone: 'error'; closeLabel: string; onClose: () => void }
  )) {
  const element = useRef<HTMLDivElement>(null)
  const { icon, glyph } = TONES[tone]
  const host = useModalHost()
  // Outside a modal the owner's status announces the info toast; inside one it is out of that status, so it is its own.
  const role = tone === 'info' && host ? 'status' : TONES[tone].role

  // Again when the host changes: a new place is a new element.
  useEffect(() => {
    const toast = element.current
    // The modal may leave the page in the same render that puts the toast in it: showing it there throws, and the
    // error takes the whole app down. The new host shows it.
    if (toast?.isConnected) toast.showPopover?.()
    return () => {
      try {
        toast?.hidePopover?.()
      } catch {
        // Already gone with its element.
      }
    }
  }, [host])

  const toast = (
    <div
      ref={element}
      popover="manual"
      role={role}
      className={cx(
        'fixed inset-x-4 top-auto bottom-6 mx-auto my-0 flex w-max max-w-toast items-center gap-2.5 overflow-visible rounded-xl border-0 bg-text px-4 py-3 text-sm text-bg shadow-(--shadow-float) mb-safe',
        className,
      )}
      {...props}
    >
      {glyph(cx('size-4.5 shrink-0', icon))}
      <span dir="auto" className="min-w-0 wrap-anywhere">
        {children}
      </span>
      {action && (
        <button
          type="button"
          onClick={action.onAction}
          className="shrink-0 rounded-md px-1.5 py-0.5 font-medium pointer-coarse:-my-2.5 pointer-coarse:min-h-11 pointer-coarse:px-3 underline underline-offset-2 hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bg"
        >
          {action.label}
        </button>
      )}
      {tone === 'error' && (
        <button
          type="button"
          aria-label={closeLabel}
          onClick={onClose}
          className="grid size-6 shrink-0 place-items-center rounded-md opacity-70 hover:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bg"
        >
          {FeedbackIcons.toastClose}
        </button>
      )}
    </div>
  )

  return host ? createPortal(toast, host) : toast
}
