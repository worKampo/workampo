import { type ReactNode, type RefObject, useEffect, useState } from 'react'
import { MenuScope } from '../../../overlays/overlays'
import { MenuHostContext } from '../place-context'

// A native modal <dialog>: showModal makes the page inert and traps the focus with no injected styles,
// which the CSP would block. Esc, the scrim and the caller close it by unmounting it.
export function SideMenu({
  label,
  onClose,
  opener,
  children,
}: {
  label: string
  onClose: () => void
  opener: RefObject<HTMLElement | null>
  children: ReactNode
}) {
  // State, not a ref: the menus inside portal into it, since everything outside a modal dialog is inert.
  const [dialog, setDialog] = useState<HTMLDialogElement | null>(null)

  // The company link goes first; unmounting removes the dialog without close(), so the focus is given back.
  useEffect(() => {
    if (!dialog) return
    dialog.showModal()
    dialog.querySelector<HTMLElement>('a[href], button')?.focus()
    return () => opener.current?.focus()
  }, [dialog, opener])

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the scrim click has Esc as its keyboard way (onCancel).
    <dialog
      ref={setDialog}
      aria-label={label}
      aria-modal="true"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      // The panel fills the dialog, so only the scrim around it reaches the dialog itself.
      onClick={(event) => event.target === event.currentTarget && onClose()}
      className="fixed inset-y-0 start-0 end-auto h-auto max-h-none w-70 max-w-full border-e border-border bg-chrome text-text shadow-(--shadow-drawer-start) backdrop:bg-scrim rtl:shadow-(--shadow-drawer) motion-safe:animate-slide motion-safe:backdrop:animate-fade rtl:motion-safe:animate-slide-rtl"
    >
      <MenuScope container={dialog} side="top">
        <MenuHostContext value={{ container: dialog }}>
          <div className="flex h-full flex-col pt-safe ps-safe pb-safe">
            <div className="flex min-h-0 grow flex-col gap-4 p-3">{children}</div>
          </div>
        </MenuHostContext>
      </MenuScope>
    </dialog>
  )
}
