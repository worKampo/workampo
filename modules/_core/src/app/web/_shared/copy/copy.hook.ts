import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { useToast } from '../toast/toast'

// Copies to the clipboard and says so in a toast; with no clipboard or a refusal, the error toast shows the text to copy by hand.
export function useCopy() {
  const { t } = useTranslation('common')
  const show = useToast()

  const copyText = useCallback(
    async (text: string, done?: string) => {
      try {
        await navigator.clipboard.writeText(text)
        show({ tone: 'success', text: done ?? t('copy.done') })
      } catch {
        show({ tone: 'error', text: t('copy.failed', { text }) })
      }
    },
    [show, t],
  )

  const copyLink = useCallback(
    (url?: string) => copyText(url ?? window.location.href, t('copy.link_done')),
    [copyText, t],
  )

  return { copyText, copyLink }
}
