import { CopyLine } from '@workampo/ui/actions'
import { Text } from '@workampo/ui/content'
import { useTranslation } from 'react-i18next'
import { useMe } from '#app/use-cases/access/me.hook'
import type { MemberRow } from '#app/use-cases/companies/members/list-members/list-members.hook'
import { useMember } from '#app/use-cases/companies/members/person-summary/person-summary.record.hook'
import { useCompanyContext } from '#app/use-cases/companies/workspace/read-context/read-context.hook'
import { useCopy } from '../../../../_shared/copy/copy.hook'
import { RouteDrawer } from '../../../../_shared/drawer/route-drawer/route-drawer'
import { Hint } from '../../../../_shared/layout/_shared/hint'
import { Stack } from '../../../../_shared/layout/_shared/stack'
import { LoadError } from '../../../../_shared/load-error'
import { DrawerAccess } from '../../../../_shared/no-access/drawer-access/drawer-access'
import { Facts } from '../../../../_shared/record/_shared/facts'
import { RecordButton } from '../../../../_shared/record/_shared/record-button'
import { RecordName } from '../../../../_shared/record/_shared/record-name'
import { RecordSection } from '../../../../_shared/record/_shared/record-section'
import { RecordSkeleton } from '../../../../_shared/record/_shared/record-skeleton'
import { mediumDate, timeAgo } from '../../../../_shared/short-date/short-date'
import { PersonAvatar } from '../../_shared/person-avatar'
import { Inviter } from '../_shared/inviter'
import { RecordAccesses } from './record.accesses'

// The record of a person of the company, read-only: when they joined and who invited them, their accesses and, for who may read it, the way
// to their history. `row` is what the list knows of them, which shows at once.
export function MemberRecord({
  slug,
  userId,
  row,
  onLost,
}: {
  slug: string
  userId: string
  row: MemberRow | undefined
  onLost: () => void
}) {
  const { t, i18n } = useTranslation('team')
  const company = useCompanyContext(slug)
  const me = useMe()
  const { copyText } = useCopy()
  const member = useMember({ slug, userId, onLost })
  const known = member.isMissing ? undefined : (member.data ?? row)
  const name = known && (known.name || known.email)
  // The email goes under the name or, without one, is the title: its copy goes with it.
  const copy = known && {
    label: t('record.copy_email'),
    onCopy: () => void copyText(known.email, t('record.email_copied')),
  }
  const joined = member.data && new Date(member.data.joinedAt)
  const role = company.data?.role
  const isOwner = member.data?.roles.some(({ roleKey }) => roleKey === 'owner')
  const others = me.data?.id === userId ? 'record.own_help' : 'record.sum_help'

  return (
    <RouteDrawer
      param="member"
      type="record"
      readOnly
      title={name ?? t('record.title')}
      avatar={
        name !== undefined && <PersonAvatar person={{ userId, name, state: 'member' }} size="lg" />
      }
      meta={known?.name && copy && <CopyLine {...copy}>{known.email}</CopyLine>}
      titleCopy={known?.name ? undefined : copy}
    >
      {member.isMissing ? (
        <DrawerAccess kind="not_found" place={company.data?.name ?? ''} />
      ) : (
        <Stack gap="lg">
          {member.isError && (
            <LoadError
              title={t('record.load_error')}
              detail={t('page.load_error_detail')}
              error={member.error}
              onRetry={() => void member.refetch()}
            />
          )}
          {!member.data && !member.isError && <RecordSkeleton label={t('record.loading')} />}
          {member.data && joined && (
            <>
              <Facts
                items={[
                  {
                    term: t('record.joined'),
                    details: (
                      <Hint content={timeAgo(joined, { language: i18n.language, now: new Date() })}>
                        <RecordName>
                          <time dateTime={joined.toISOString()}>
                            {mediumDate(joined, i18n.language)}
                          </time>
                        </RecordName>
                      </Hint>
                    ),
                  },
                  ...(member.data.invitedBy
                    ? [
                        {
                          term: t('invitation.invited_by'),
                          details: <Inviter slug={slug} inviter={member.data.invitedBy} />,
                        },
                      ]
                    : []),
                ]}
              />
              <RecordAccesses
                slug={slug}
                title={t('record.accesses')}
                accesses={member.data.roles}
                help={t(isOwner ? 'record.owner_help' : others)}
              />
              {/* The history is of the whole company: only who administers it all reads it. */}
              {(role === 'owner' || role === 'admin') && (
                <RecordSection title={t('record.history')}>
                  <Text size="xs" tone="muted">
                    {t('record.history_text')}
                  </Text>
                  <RecordButton
                    to="/c/$slug/history"
                    params={{ slug }}
                    search={{ about: userId } as never}
                  >
                    {t('record.see_history')}
                  </RecordButton>
                </RecordSection>
              )}
            </>
          )}
        </Stack>
      )}
    </RouteDrawer>
  )
}
