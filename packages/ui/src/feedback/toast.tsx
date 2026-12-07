import { type ComponentProps, type ReactNode, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { cx } from '../_shared/cx'

// The icon takes the tone of the opposite theme (the -inverted tokens): the surface is inverted, ink on a light page.
const TONES = {
  success: { role: 'status', icon: 'text-pos-inverted', glyph: 'm5 12 5 5 9-10' },
  error: {
    role: 'alert',
    icon: 'text-neg-inverted',
    glyph: 'M12 7v6M12 16.5h.01',
  },
  // Neither a result nor an alarm: something the page offers (the new version, ticket 313). It takes the ink
  // of the text, the reload glyph, and no role of its own: its owner puts it inside a status that is always there.
  info: {
    role: 'none',
    icon: 'text-bg',
    glyph: 'M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8M21 3v5h-5',
  },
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
  // biome-ignore lint/correctness/useExhaustiveDependencies: host is the trigger, not a value read.
  useEffect(() => {
    const toast = element.current
    toast?.showPopover?.()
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
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className={cx('size-4.5 shrink-0', icon)}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {tone === 'error' && <circle cx="12" cy="12" r="9" />}
        <path d={glyph} />
      </svg>
      <span dir="auto" className="min-w-0">
        {children}
      </span>
      {action && (
        <button
          type="button"
          onClick={action.onAction}
          className="shrink-0 rounded-md px-1.5 py-0.5 font-medium underline underline-offset-2 hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bg"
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
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="size-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          >
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>
      )}
    </div>
  )

  return host ? createPortal(toast, host) : toast
}
