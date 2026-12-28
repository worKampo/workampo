import {
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from 'react'
import { MenuScope } from '../../../overlays/overlays'
import { MenuHostContext } from '../app-shell.place-context'

const SWIPE_PX = 60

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

  // The company goes first, or the close button when its name opens nothing; unmounting removes the dialog without close(), so the focus is given back.
  useEffect(() => {
    if (!dialog) return
    dialog.showModal()
    dialog.querySelector<HTMLElement>('a[href], button')?.focus()
    return () => opener.current?.focus()
  }, [dialog, opener])

  // A finger that goes down and is dragged more than 60 px towards the start edge, more sideways than up or
  // down, closes the menu; a mouse never does.
  const start = useRef<{ id: number; x: number; y: number } | null>(null)
  const down = (event: ReactPointerEvent) => {
    start.current =
      event.pointerType === 'touch' && event.isPrimary
        ? { id: event.pointerId, x: event.clientX, y: event.clientY }
        : null
  }
  const up = (event: ReactPointerEvent) => {
    const from = start.current
    start.current = null
    if (!from || from.id !== event.pointerId) return
    const rtl = dialog?.closest('[dir]')?.getAttribute('dir') === 'rtl'
    const towardsStart = (rtl ? 1 : -1) * (event.clientX - from.x)
    if (towardsStart > SWIPE_PX && towardsStart > Math.abs(event.clientY - from.y)) onClose()
  }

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
      onPointerDown={down}
      onPointerUp={up}
      onPointerCancel={() => {
        start.current = null
      }}
      className="fixed inset-y-0 start-0 end-auto h-auto max-h-none w-70 max-w-full touch-pan-y border-e border-border bg-chrome text-text shadow-(--shadow-drawer-start) backdrop:bg-scrim rtl:shadow-(--shadow-drawer) motion-safe:animate-slide motion-safe:backdrop:animate-fade rtl:motion-safe:animate-slide-rtl"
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
