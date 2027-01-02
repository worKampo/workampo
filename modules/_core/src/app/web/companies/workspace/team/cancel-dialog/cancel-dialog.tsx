import { Button } from '@workampo/ui/actions'
import { AlertDialog } from '@workampo/ui/overlays'
import { useTranslation } from 'react-i18next'
import { ApiError } from '#app/use-cases/_shared/api-error/api-error'
import { errorKeyOf } from '#app/use-cases/_shared/error-key/error-key'
import { useCancelInvitation } from '#app/use-cases/companies/invitations/cancel-invitation/cancel-invitation.hook'
import { pageTitle } from '../../../../_shared/page-title-focus/page-title-focus'
import { menuButtonOf } from '../../../../_shared/row-focus'
import { useToast } from '../../../../_shared/toast/toast'
import type { Invited } from '../renewal/renewal.hook'

// «¿Cancelar la invitación de X?», from its row or its record. Without connection, or refused, it stays open to try again.
export function CancelDialog({
  slug,
  invited: { id, email },
  onClose,
  onDone,
  onGone,
}: {
  slug: string
  invited: Invited
  onClose: () => void
  onDone: () => void
  // Accepted or cancelled by someone else meanwhile.
  onGone: () => void
}) {
  const { t } = useTranslation('team')
  const { t: te } = useTranslation(['companies', 'access', 'api', 'common'])
  const toast = useToast()
  const cancel = useCancelInvitation(slug)
  const confirm = () => {
    if (cancel.isPending) return
    cancel.mutate(id, {
      onSuccess: onDone,
      onError: (error) => {
        const status = error instanceof ApiError ? error.status : undefined
        if (status === 404) return onGone()
        const text = status === 0 ? t('invitation.cancel_offline') : te(errorKeyOf(error))
        toast({ tone: 'error', text })
      },
    })
  }
  // While the request is out the dialog stays: what comes after belongs to its answer.
  const close = () => {
    if (!cancel.isPending) onClose()
  }

  return (
    <AlertDialog
      open
      title={t('invitation.cancel_title', { email })}
      description={t('invitation.cancel_text')}
      onCancel={close}
      returnFocus={() => menuButtonOf(id) ?? pageTitle()}
      actions={
        <>
          <Button variant="secondary" onClick={close}>
            {t('invitation.keep')}
          </Button>
          <Button variant="danger" aria-busy={cancel.isPending || undefined} onClick={confirm}>
            {t('invitation.cancel')}
          </Button>
        </>
      }
    />
  )
}
