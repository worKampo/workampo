import { type ReactNode, useEffect, useId, useRef, useState } from 'react'
import { EditSurface } from '../../forms/forms'
import type { TitleTools } from '../../layout/_shared/title-tools-context'
import { type DrawerSteps, useDrawerSteps } from '../drawer-steps/drawer-steps'
import { DrawerDiscard } from './drawer.discard'
import { closeButton, focusFirst, raiseInner, useDialogHost } from './drawer.drawer-layers'
import { DrawerFoot } from './drawer.foot'
import { DrawerHead } from './drawer.head'
import { DrawerShell } from './drawer.shell'

// docs/design/components.md, "Drawer": a panel at the end side, modal (a native <dialog> opened with
// showModal: the page goes inert and the focus is trapped with no injected styles, which the CSP would
// block) or docked beside the page. It never closes itself: the caller changes `open` in `onClose`, which
// is called once closing is decided. The backdrop does nothing; Esc, «Cerrar» and a footer element with
// `data-drawer-close` ask for closing, and a dirty drawer asks «¿Descartar los cambios?» first.

export type DrawerLabels = {
  close: string
  discard: { title: string; description: string; keep: string; confirm: string }
}

// `form` is the id of the form in the body: the save button submits it (so its validation runs and Enter in a
// field saves), and `onSave` is then optional.
export type DrawerSaveBar = {
  onSave?: () => void
  form?: string
  busy?: boolean
  disabled?: boolean
  labels: { text: string; cancel: string; save: string; saving: string }
}

// `type` (docs/design/components.md, "Drawer", "Its type"): a `record` opens announced on its title and never
// shows a bar; a `form`, the default, opens on its first field and, with `saveBar`, its foot is the docked bar
// from the first change.
export function Drawer({
  open,
  type = 'form',
  readOnly = false,
  saveBar,
  title,
  avatar,
  meta,
  mode = 'modal',
  onClose,
  dirty = false,
  labels,
  tools,
  steps,
  footer,
  children,
}: {
  open: boolean
  type?: 'record' | 'form'
  readOnly?: boolean
  saveBar?: DrawerSaveBar
  title: string
  // A record's image, before its title (docs/design/components.md, "Drawer").
  avatar?: ReactNode
  meta?: ReactNode
  mode?: 'modal' | 'docked'
  onClose: () => void
  dirty?: boolean
  labels: DrawerLabels
  tools?: TitleTools
  // ↑ ↓ before «Cerrar»: the records around this one in the list it was opened from.
  steps?: DrawerSteps | undefined
  footer?: ReactNode
  children: ReactNode
}) {
  const { dialog, host, hostRef } = useDialogHost()
  const opener = useRef<HTMLElement | null>(null)
  const titleId = useId()
  const [asking, setAskingState] = useState(false)
  // The question as the last event left it: a callback of a piece that is going away must not read an old one.
  const askingNow = useRef(false)
  const setAsking = (value: boolean) => {
    askingNow.current = value
    setAskingState(value)
  }
  // Pieces inside (a field with a text typed) that hold work not yet saved, without the screen wiring `dirty`.
  const [pendingInside, setPendingInside] = useState(false)
  // What the pieces report now; `pendingInside` keeps the question's reason until the person answers it.
  const reported = useRef(false)
  const modal = mode === 'modal'
  const barShown = saveBar !== undefined && type === 'form' && dirty && !readOnly

  useEffect(() => {
    if (!open || !modal) return

    // Unmounting removes the dialog without close(), so the browser would not give the focus back. StrictMode
    // runs this twice: the second run finds the focus inside and an open dialog (showModal() would throw).
    const active = document.activeElement
    if (!dialog.current?.contains(active))
      opener.current = active instanceof HTMLElement ? active : null
    if (dialog.current && !dialog.current.open) {
      dialog.current.showModal()
      raiseInner(dialog.current)
    }
    if (dialog.current) focusFirst(dialog.current, type)

    return () => opener.current?.focus()
  }, [open, modal, type])

  useDrawerSteps(steps, { dialog, open })

  const unsaved = dirty || pendingInside

  // A drawer closed or clean while asking (the browser's Back, a save) must not ask on its own later.
  if (asking && (!open || !unsaved)) setAsking(false)
  if (!open && pendingInside) setPendingInside(false)

  if (!open) return null

  const request = () => {
    if (unsaved) setAsking(true)
    else onClose()
  }

  const panel = (
    <EditSurface
      type={type}
      readOnly={readOnly}
      onPendingChange={(pending) => {
        reported.current = pending
        // A save in flight answered while the question is open: the answer may be a failure or the screen's own
        // dialog, so the question stays until the person answers it, and the drawer never closes on its own.
        if (!pending && askingNow.current && !dirty) return
        setPendingInside(pending)
      }}
    >
      <DrawerHead
        titleId={titleId}
        title={title}
        avatar={avatar}
        record={type === 'record'}
        meta={meta}
        tools={tools}
        steps={steps}
        closeLabel={labels.close}
        onClose={request}
        // While work is pending the press must not take the focus out of the field: leaving it would save the
        // text before the question, and the question would never show.
        holdFocus={unsaved}
      />
      <div
        // Another record starts from its top.
        key={steps?.at}
        data-drawer-body
        className="flex min-h-0 grow flex-col gap-6 overflow-y-auto overscroll-contain p-6 max-sm:p-4"
      >
        {children}
      </div>
      <DrawerFoot
        bar={barShown ? saveBar : undefined}
        footer={saveBar && type === 'form' && !readOnly ? undefined : footer}
        onClose={request}
      />
      <DrawerDiscard
        open={asking && unsaved}
        labels={labels.discard}
        returnFocus={() => closeButton(dialog.current)}
        onKeep={() => {
          setAsking(false)
          setPendingInside(reported.current)
        }}
        onDiscard={() => {
          setAsking(false)
          onClose()
        }}
      />
    </EditSurface>
  )

  return (
    <DrawerShell
      modal={modal}
      titleId={titleId}
      hostRef={hostRef}
      host={host}
      onRequestClose={request}
    >
      {panel}
    </DrawerShell>
  )
}
