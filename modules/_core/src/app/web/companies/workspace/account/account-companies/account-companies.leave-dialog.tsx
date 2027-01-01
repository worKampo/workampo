import { Button } from '@workampo/ui/actions'
import { AlertDialog } from '@workampo/ui/overlays'
import { useTranslation } from 'react-i18next'
import { pageTitle } from '../../../../_shared/page-title-focus/page-title-focus'

// «¿Salir de X?». There is nothing to type: whoever leaves is invited again. Without connection it stays open to try again.
export function LeaveDialog({
  company,
  busy,
  onCancel,
  onConfirm,
}: {
  company: string
  busy: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  const { t } = useTranslation('account')

  return (
    <AlertDialog
      open
      title={t('leaving.title', { company })}
      description={t('leaving.text')}
      onCancel={onCancel}
      returnFocus={pageTitle}
      actions={
        <>
          <Button variant="secondary" onClick={onCancel}>
            {t('leaving.cancel')}
          </Button>
          <Button variant="danger" aria-busy={busy || undefined} onClick={onConfirm}>
            {t('leaving.confirm')}
          </Button>
        </>
      }
    />
  )
}
