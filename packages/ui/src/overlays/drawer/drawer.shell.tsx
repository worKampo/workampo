import type { ReactNode, Ref } from 'react'
import { cx } from '../../_shared/cx'
import { MenuScope } from '../menu/menu.scope'
import { raiseInner } from './drawer.drawer-layers'

// The drawer's frame: a section beside the page when docked, or a native <dialog> at the end side when modal.
export function DrawerShell({
  modal,
  titleId,
  hostRef,
  host,
  onRequestClose,
  children,
}: {
  modal: boolean
  titleId: string
  hostRef: Ref<HTMLDialogElement>
  host: HTMLElement | null
  onRequestClose: () => void
  children: ReactNode
}) {
  if (!modal) {
    return (
      <section
        aria-labelledby={titleId}
        data-slot="drawer"
        className="flex h-full min-h-0 w-full max-w-120 flex-col border-s border-border bg-drawer text-text shadow-(--shadow-drawer)"
      >
        {children}
      </section>
    )
  }

  return (
    <dialog
      ref={hostRef}
      aria-modal="true"
      aria-labelledby={titleId}
      data-slot="drawer"
      onCancel={(event) => {
        // A dialog inside it (the guard, a caller's) has its own Esc, which bubbles through React.
        if (event.target !== event.currentTarget) return
        event.preventDefault()
        onRequestClose()
      }}
      // Chrome closes anyway on a repeated Esc without user activation; it reopens at once.
      onClose={(event) => {
        // The close of a dialog inside it bubbles through React too; only its own reopens it.
        if (event.target !== event.currentTarget || event.currentTarget.open) return
        event.currentTarget.showModal()
        raiseInner(event.currentTarget)
      }}
      className={cx(
        'fixed inset-y-0 start-auto end-0 m-0 h-auto max-h-none w-120 max-w-full flex-col border-0 border-s border-border bg-drawer p-0 text-text shadow-(--shadow-drawer) backdrop:bg-scrim open:flex',
        'motion-safe:animate-slide-rtl motion-safe:backdrop:animate-fade rtl:motion-safe:animate-slide',
      )}
    >
      <MenuScope container={host}>{children}</MenuScope>
    </dialog>
  )
}
