import { RiskyAction, RiskyActions } from '@workampo/ui/actions'
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useInvitation } from '#app/use-cases/companies/invitations/read-invitation/read-invitation.hook'
import type { MemberRow } from '#app/use-cases/companies/members/list-members/list-members.hook'
import { useCompanyContext } from '#app/use-cases/companies/workspace/read-context/read-context.hook'
import { RouteDrawer } from '../../../../_shared/drawer/route-drawer/route-drawer'
import { Stack } from '../../../../_shared/layout/_shared/stack'
import { LoadError } from '../../../../_shared/load-error'
import { DrawerAccess } from '../../../../_shared/no-access/drawer-access/drawer-access'
import { RecordSkeleton } from '../../../../_shared/record/_shared/record-skeleton'
import { useRetry } from '../../../../_shared/retry.hook'
import { PersonAvatar } from '../../_shared/person-avatar'
import { useGiving } from '../record/give-access/give-access.hook'
import type { RowChange } from '../record/record.access-changes.hook'
import type { Invited } from '../renewal/renewal.hook'
import { InvitationAccesses } from './invitation-record.accesses'
import { InvitationCard } from './invitation-record.card'

// The record of someone invited who has not joined yet, by the code of the invitation: only what it gives changes here. `row` is what the list knows of
// it, which shows at once.
export function InvitationRecord({
  slug,
  altKey,
  row,
  isRenewing,
  startChange,
  onRenew,
  onCancel,
  onLost,
}: {
  slug: string
  altKey: string
  row: MemberRow | undefined
  isRenewing: (id: string) => boolean
  startChange: (id: string) => RowChange
  onRenew: (invited: Invited) => void
  onCancel: (invited: Invited) => void
  onLost: () => void
}) {
  const { t } = useTranslation('team')
  const company = useCompanyContext(slug).data?.name ?? ''
  const invitation = useInvitation({ slug, altKey, onLost })
  const content = useRef<HTMLDivElement>(null)
  const retry = useRetry(invitation, () => content.current?.firstElementChild)
  const giving = useGiving()
  const { data } = invitation
  const known = invitation.isMissing ? undefined : (data ?? row)

  return (
    <RouteDrawer
      param="invitation"
      type="record"
      readOnly={!data}
      dirty={giving.isDirty}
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
        <Stack ref={content} gap="lg">
          {retry.failure && (
            <LoadError
              title={t('invitation.load_error')}
              detail={t('page.load_error_detail')}
              error={retry.failure.error}
              {...retry.notice}
            />
          )}
          {!data && !retry.failure && <RecordSkeleton label={t('invitation.loading')} />}
          {data && (
            <>
              <InvitationCard
                slug={slug}
                invitation={data}
                isRenewing={isRenewing(data.id)}
                onRenew={() => onRenew(data)}
              />
              <InvitationAccesses
                slug={slug}
                invitation={data}
                giving={giving}
                startChange={() => startChange(data.id)}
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
