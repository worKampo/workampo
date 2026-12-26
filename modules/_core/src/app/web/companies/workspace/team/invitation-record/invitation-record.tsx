import { RiskyAction, RiskyActions } from '@workampo/ui/actions'
import { useTranslation } from 'react-i18next'
import { useInvitation } from '#app/use-cases/companies/invitations/read-invitation/read-invitation.hook'
import type { MemberRow } from '#app/use-cases/companies/members/list-members/list-members.hook'
import { useCompanyContext } from '#app/use-cases/companies/workspace/read-context/read-context.hook'
import { RouteDrawer } from '../../../../_shared/drawer/route-drawer/route-drawer'
import { Stack } from '../../../../_shared/layout/_shared/stack'
import { LoadError } from '../../../../_shared/load-error'
import { DrawerAccess } from '../../../../_shared/no-access/drawer-access/drawer-access'
import { RecordSkeleton } from '../../../../_shared/record/_shared/record-skeleton'
import { PersonAvatar } from '../../_shared/person-avatar'
import { RecordAccesses } from '../record/record.accesses'
import type { Invited } from '../renewal/renewal.hook'
import { InvitationCard } from './invitation-record.card'

// The record of someone invited who has not joined yet, by the code of the invitation. `row` is what the list knows of
// it, which shows at once.
export function InvitationRecord({
  slug,
  altKey,
  row,
  isRenewing,
  onRenew,
  onCancel,
  onLost,
}: {
  slug: string
  altKey: string
  row: MemberRow | undefined
  isRenewing: (id: string) => boolean
  onRenew: (invited: Invited) => void
  onCancel: (invited: Invited) => void
  onLost: () => void
}) {
  const { t } = useTranslation('team')
  const company = useCompanyContext(slug).data?.name ?? ''
  const invitation = useInvitation({ slug, altKey, onLost })
  const { data } = invitation
  const known = invitation.isMissing ? undefined : (data ?? row)

  return (
    <RouteDrawer
      param="invitation"
      type="record"
      readOnly
      title={known?.email ?? t('invitation.title')}
      avatar={
        known && (
          <PersonAvatar
            person={{ userId: known.id, name: known.email, state: 'invited' }}
            size="lg"
          />
        )
      }
      meta={known && t('invitation.pending')}
    >
      {invitation.isMissing ? (
        <DrawerAccess kind="not_found" place={company} />
      ) : (
        <Stack gap="lg">
          {invitation.isError && (
            <LoadError
              title={t('invitation.load_error')}
              detail={t('page.load_error_detail')}
              error={invitation.error}
              onRetry={() => void invitation.refetch()}
            />
          )}
          {!data && !invitation.isError && <RecordSkeleton label={t('invitation.loading')} />}
          {data && (
            <>
              <InvitationCard
                slug={slug}
                invitation={data}
                isRenewing={isRenewing(data.id)}
                onRenew={() => onRenew(data)}
              />
              <RecordAccesses
                slug={slug}
                title={t('invitation.accesses')}
                accesses={data.accesses}
                help={t('record.sum_help')}
              />
              <RiskyActions label={t('invitation.risky')}>
                <RiskyAction onClick={() => onCancel(data)}>{t('invitation.cancel')}</RiskyAction>
              </RiskyActions>
            </>
          )}
        </Stack>
      )}
    </RouteDrawer>
  )
}
