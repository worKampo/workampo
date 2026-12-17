import { type ReactNode, useEffect, useId, useRef, useState } from 'react'
import { cx } from '../_shared/cx'
import { Button } from '../actions/button'
import { TitleRow } from '../layout/title-row'
import { type TitleTools, TitleToolsContext } from '../layout/title-tools-context'
import { AlertDialog } from './alert-dialog'
import { DeferredTooltip } from './deferred-tooltip'
import { OverlaysIcons } from './overlays-icons'

// docs/design/components.md, "Drawer": a panel at the end side, modal (a native <dialog> opened with
// showModal: the page goes inert and the focus is trapped with no injected styles, which the CSP would
// block) or docked beside the page. It never closes itself: the caller changes `open` in `onClose`, which
// is called once closing is decided. The backdrop does nothing; Esc, «Cerrar» and a footer element with
// `data-drawer-close` ask for closing, and a dirty drawer asks «¿Descartar los cambios?» first.
const FIELD =
  'input:not([type="hidden"]):not(:disabled), textarea:not(:disabled), select:not(:disabled), [contenteditable]'
const CONTROL = `${FIELD}, button:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])`

export type DrawerLabels = {
  close: string
  discard: { title: string; description: string; keep: string; confirm: string }
}

export function Drawer({
  open,
  title,
  meta,
  mode = 'modal',
  onClose,
  dirty = false,
  labels,
  tools,
  footer,
  children,
}: {
  open: boolean
  title: string
  meta?: ReactNode
  mode?: 'modal' | 'docked'
  onClose: () => void
  dirty?: boolean
  labels: DrawerLabels
  tools?: TitleTools
  footer?: ReactNode
  children: ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const opener = useRef<HTMLElement | null>(null)
  const titleId = useId()
  const [asking, setAsking] = useState(false)
  const modal = mode === 'modal'

  useEffect(() => {
    if (!open || !modal) return

    // Unmounting removes the dialog without close(), so the browser would not give the focus back. StrictMode
    // runs this twice: the second run finds the focus inside and an open dialog (showModal() would throw).
    const active = document.activeElement
    if (!dialog.current?.contains(active))
      opener.current = active instanceof HTMLElement ? active : null
    if (!dialog.current?.open) dialog.current?.showModal()
    // As the mockup: the body's first field, else its first control, else the footer's; never the head's tools.
    const body = dialog.current?.querySelector('[data-drawer-body]')
    const foot = dialog.current?.querySelector('[data-drawer-foot]')
    ;(
      body?.querySelector<HTMLElement>(FIELD) ??
      body?.querySelector<HTMLElement>(CONTROL) ??
      foot?.querySelector<HTMLElement>(CONTROL)
    )?.focus()

    return () => opener.current?.focus()
  }, [open, modal])

  // A drawer closed or clean while asking (the browser's Back, a save) must not ask on its own later.
  if (asking && (!open || !dirty)) setAsking(false)

  if (!open) return null

  const request = () => {
    if (dirty) setAsking(true)
    else onClose()
  }

  const panel = (
    <>
      <div className="flex items-start gap-2 border-b border-border px-6 pt-6 pb-4 max-sm:px-4">
        <div className="flex min-w-0 grow flex-col gap-1">
          {/* A drawer's own tools, not the page's behind it. */}
          <TitleToolsContext.Provider value={tools}>
            <TitleRow hasTitle>
              <h2 id={titleId} className="min-w-0 text-base font-semibold wrap-anywhere text-text">
                {title}
              </h2>
            </TitleRow>
          </TitleToolsContext.Provider>
          {meta ? <div className="text-body text-text-2">{meta}</div> : null}
        </div>
        <DeferredTooltip content={labels.close}>
          <Button
            variant="quiet"
            size="icon"
            aria-label={labels.close}
            onClick={request}
            className="shrink-0 text-text-1b"
          >
            {OverlaysIcons.close}
          </Button>
        </DeferredTooltip>
      </div>
      <div
        data-drawer-body
        className="flex min-h-0 grow flex-col gap-6 overflow-y-auto p-6 max-sm:p-4"
      >
        {children}
      </div>
      {footer ? (
        // biome-ignore lint/a11y/noStaticElementInteractions: delegates the click of the buttons inside it
        <div
          role="presentation"
          data-drawer-foot
          className="flex flex-wrap justify-end gap-2 border-t border-border px-6 py-4 max-sm:px-4"
          onClick={(event) => {
            const target = event.target
            if (target instanceof Element && target.closest('[data-drawer-close]')) request()
          }}
        >
          {footer}
        </div>
      ) : null}
      <AlertDialog
        open={asking && dirty}
        title={labels.discard.title}
        description={labels.discard.description}
        onCancel={() => setAsking(false)}
        actions={
          <>
            <Button variant="secondary" onClick={() => setAsking(false)}>
              {labels.discard.keep}
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                setAsking(false)
                onClose()
              }}
            >
              {labels.discard.confirm}
            </Button>
          </>
        }
      />
    </>
  )

  if (!modal) {
    return (
      <section
        aria-labelledby={titleId}
        data-slot="drawer"
        className="flex h-full min-h-0 w-full max-w-120 flex-col border-s border-border bg-drawer text-text shadow-(--shadow-drawer)"
      >
        {panel}
      </section>
    )
  }

  return (
    <dialog
      ref={dialog}
      aria-modal="true"
      aria-labelledby={titleId}
      data-slot="drawer"
      onCancel={(event) => {
        // A dialog inside it (the guard, a caller's) has its own Esc, which bubbles through React.
        if (event.target !== event.currentTarget) return
        event.preventDefault()
        request()
      }}
      // Chrome closes anyway on a repeated Esc without user activation; it reopens at once.
      onClose={(event) => {
        // The close of a dialog inside it bubbles through React too; only its own reopens it.
        if (event.target !== event.currentTarget || event.currentTarget.open) return
        event.currentTarget.showModal()
        // Chrome closes a dialog opened inside it together with it, and the inner one may reopen first:
        // raised again, it stays above the drawer instead of under it, out of reach.
        for (const inner of event.currentTarget.querySelectorAll('dialog[open]')) {
          if (!(inner instanceof HTMLDialogElement)) continue
          inner.close()
          inner.showModal()
        }
      }}
      className={cx(
        'fixed inset-y-0 start-auto end-0 m-0 h-auto max-h-none w-120 max-w-full flex-col border-0 border-s border-border bg-drawer p-0 text-text shadow-(--shadow-drawer) backdrop:bg-scrim open:flex',
        'motion-safe:animate-slide-rtl motion-safe:backdrop:animate-fade rtl:motion-safe:animate-slide',
      )}
    >
      {panel}
    </dialog>
  )
}
