import { Toast } from '@workampo/ui/feedback'
import { createContext, type ReactNode, useContext, useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import { type Message, useToastLifecycle } from './toast.hook'

const ToastContext = createContext<((message: Message) => void) | undefined>(undefined)

// One toast at a time (docs/design/components.md, "Inverted surfaces"): a new one replaces the shown one.
// Hovering or focusing it holds it; Esc closes it (see useToastLifecycle).
export function ToastProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation('common')
  const { shown, show, hide, setPointerOn, setFocusOn } = useToastLifecycle()
  const value = useMemo(() => show, [show])

  return (
    <ToastContext value={value}>
      {children}
      {shown && (
        <Toast
          key={shown.id}
          tone={shown.tone}
          closeLabel={t('toast.close')}
          onClose={hide}
          action={
            shown.action && {
              label: shown.action.label,
              onAction: () => {
                hide()
                shown.action?.onAction()
              },
            }
          }
          onPointerEnter={() => setPointerOn(true)}
          onPointerLeave={() => setPointerOn(false)}
          onFocus={() => setFocusOn(true)}
          onBlur={() => setFocusOn(false)}
        >
          {shown.text}
        </Toast>
      )}
    </ToastContext>
  )
}

export function useToast() {
  const show = useContext(ToastContext)
  if (!show) throw new Error('useToast needs a ToastProvider')
  return show
}
