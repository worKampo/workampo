import { type ReactNode, useEffect, useRef } from 'react'
import { DataIcons } from '../../data-icons'

// The touch panel's frame: a native modal <dialog> as a bottom sheet (top layer, page inert, focus trapped), like the
// overlays'. It never closes itself: Esc, a tap on the scrim and the close button ask `onClose`, which drops the draft.
// The panel inside is the `dialog` the person hears; this one is only the frame (role none).
export function FilterSheet({
  onClose,
  closeLabel,
  children,
}: {
  onClose: () => void
  closeLabel: string
  children: ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    dialog.current?.showModal()
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'

    return () => {
      document.body.style.overflow = overflow
    }
  }, [])

  return (
    <dialog
      ref={dialog}
      role="none"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      // The dialog has no padding and the panel fills it: a click on the element itself is a click on the scrim.
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
      className="m-0 mt-auto h-fit max-h-dvh w-full max-w-none overflow-y-auto overscroll-contain rounded-t-2xl border-0 bg-surface p-0 pb-safe text-text shadow-(--shadow-modal) backdrop:bg-scrim motion-safe:animate-sheet-rise motion-safe:backdrop:animate-fade"
    >
      <button
        type="button"
        aria-label={closeLabel}
        onClick={onClose}
        className="absolute end-2 top-2 z-10 grid size-11 place-items-center rounded-lg text-text-1 hover:bg-text/7 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui"
      >
        {DataIcons.x}
      </button>
      {children}
    </dialog>
  )
}
