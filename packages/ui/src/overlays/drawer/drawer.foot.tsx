import type { ReactNode } from 'react'
import { SaveBar } from '../../forms/forms'

type Bar = {
  onSave?: () => void
  form?: string
  busy?: boolean
  disabled?: boolean
  labels: { text: string; cancel: string; save: string; saving: string }
}

// The drawer's foot: the docked save bar while a form has unsaved changes; its «Cancelar» asks like «Cerrar», else the caller's footer, whose
// `data-drawer-close` elements ask for closing.
export function DrawerFoot({
  bar,
  footer,
  onClose,
}: {
  bar: Bar | undefined
  footer?: ReactNode
  onClose: () => void
}) {
  if (bar) {
    return (
      <div data-drawer-foot>
        <SaveBar
          docked
          dirty
          busy={bar.busy ?? false}
          disabled={bar.disabled ?? false}
          {...(bar.onSave && { onSave: bar.onSave })}
          {...(bar.form && { form: bar.form })}
          onCancel={onClose}
          labels={bar.labels}
        />
      </div>
    )
  }
  if (!footer) return null

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: delegates the click of the buttons inside it
    <div
      role="presentation"
      data-drawer-foot
      className="flex flex-wrap justify-end gap-2 border-t border-border px-6 py-4 max-sm:px-4"
      onClick={(event) => {
        const target = event.target
        if (target instanceof Element && target.closest('[data-drawer-close]')) onClose()
      }}
    >
      {footer}
    </div>
  )
}
