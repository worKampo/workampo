import { useTranslation } from 'react-i18next'
import type { Invitation } from '#app/use-cases/companies/invitations/read-invitation/read-invitation.hook'
import { useAccessChange } from '#app/use-cases/companies/members/change-access/change-access.hook'
import { useDeadline } from '../_shared/deadline-badge/deadline-badge.hook'
import type { Giving } from '../record/give-access/give-access.hook'
import { type RowChange, useAccessChanges } from '../record/record.access-changes.hook'
import { RecordAccesses } from '../record/record.accesses'

// «Entrará con»: what the invitation gives, changed as the accesses of a person are. Its link stays the same. An expired
// one is only read until it is renewed.
export function InvitationAccesses({
  slug,
  invitation: { id, email, accesses, hasOneAccess, expiresAt },
  giving,
  startChange,
}: {
  slug: string
  invitation: Invitation
  giving: Giving
  startChange: () => RowChange
}) {
  const { t } = useTranslation('team')
  const isExpired = useDeadline(expiresAt).state === 'expired'
  const { mutateAsync } = useAccessChange({ slug, invitationId: id })
  const { give, ...editing } = useAccessChanges({
    slug,
    holder: {
      name: email,
      accesses,
      onlyOne: hasOneAccess ? t('invitation.only_one') : undefined,
    },
    send: mutateAsync,
    startChange,
    refusalText(key) {
      if (key === 'companies:errors.invitation_invalid') return t('invitation.gone')
      if (key === 'companies:errors.invitation_expired') return t('invitation.expired')

      return key === 'companies:errors.last_access' ? t('invitation.only_one') : undefined
    },
  })

  return (
    <RecordAccesses
      slug={slug}
      title={t('invitation.accesses')}
      accesses={accesses}
      help={t(isExpired ? 'invitation.expired' : 'record.sum_help')}
      editing={isExpired ? undefined : editing}
      adding={isExpired ? undefined : { giving, give }}
    />
  )
}
