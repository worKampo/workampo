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

type Message = { tone: 'success' | 'error'; text: string }

const SHOWN_MS = { success: 4000, error: 8000 }
const ToastContext = createContext<((message: Message) => void) | undefined>(undefined)

// One toast at a time (docs/design/components.md, "Inverted surfaces"): a new one replaces the shown one.
// Hovering or focusing it holds it; Esc closes it.
// shortcut: after a hold the whole time runs again, not what was left of it; change it if a toast needs to be read slowly.
export function ToastProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation('common')
  const [shown, setShown] = useState<(Message & { id: number }) | undefined>()
  const [held, setHeld] = useState(false)
  const show = useCallback(
    (message: Message) => setShown((previous) => ({ ...message, id: (previous?.id ?? 0) + 1 })),
    [],
  )

  const id = shown?.id
  const tone = shown?.tone
  useEffect(() => {
    if (id === undefined || tone === undefined || held) return
    const timer = setTimeout(() => setShown(undefined), SHOWN_MS[tone])
    return () => clearTimeout(timer)
  }, [id, tone, held])

  useEffect(() => {
    if (id === undefined) return
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setShown(undefined)
    }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [id])

  const value = useMemo(() => show, [show])

  return (
    <ToastContext value={value}>
      {children}
      {shown && (
        <Toast
          key={shown.id}
          tone={shown.tone}
          closeLabel={t('toast.close')}
          onClose={() => setShown(undefined)}
          onPointerEnter={() => setHeld(true)}
          onPointerLeave={() => setHeld(false)}
          onFocus={() => setHeld(true)}
          onBlur={() => setHeld(false)}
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
