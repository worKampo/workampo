import { Toast } from '@workampo/ui/feedback'
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'

type Message = {
  tone: 'success' | 'error'
  text: string
  action?: { label: string; onAction: () => void }
}
type Shown = Message & { id: number }

const SHOWN_MS = { success: 4000, error: 8000 }
const ToastContext = createContext<((message: Message) => void) | undefined>(undefined)

// One toast at a time (docs/design/components.md, "Inverted surfaces"): a new one replaces the shown one.
// Hovering or focusing it holds it; Esc closes it.
// shortcut: after a hold the whole time runs again, not what was left of it; change it if a toast needs to be read slowly.
export function ToastProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation('common')
  const [shown, setShown] = useState<Shown | undefined>()
  // Pointer and focus hold the toast separately: it goes only when neither is on it.
  const [pointerOn, setPointerOn] = useState(false)
  const [focusOn, setFocusOn] = useState(false)
  const held = pointerOn || focusOn
  // The hold belongs to the toast shown, so a new one or none starts from nothing.
  const reset = useCallback((next: (previous: Shown | undefined) => Shown | undefined) => {
    setPointerOn(false)
    setFocusOn(false)
    setShown(next)
  }, [])
  const show = useCallback(
    (message: Message) => reset((previous) => ({ ...message, id: (previous?.id ?? 0) + 1 })),
    [reset],
  )
  const hide = useCallback(() => reset(() => undefined), [reset])

  const id = shown?.id
  const tone = shown?.tone
  useEffect(() => {
    if (id === undefined || tone === undefined || held) return
    const timer = setTimeout(hide, SHOWN_MS[tone])
    return () => clearTimeout(timer)
  }, [id, tone, held, hide])

  useEffect(() => {
    if (id === undefined) return
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape') hide()
    }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [id, hide])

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
