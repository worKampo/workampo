import { useTranslation } from 'react-i18next'
import type { useMember } from '#app/use-cases/companies/members/person-summary/person-summary.record.hook'
import { Hint } from '../../../../_shared/layout/_shared/hint'
import { Facts } from '../../../../_shared/record/_shared/facts'
import { RecordName } from '../../../../_shared/record/_shared/record-name'
import { mediumDate, timeAgo } from '../../../../_shared/short-date/short-date'
import { Inviter } from '../_shared/inviter'

type Member = NonNullable<ReturnType<typeof useMember>['data']>

// «Ficha»: when the person joined and, if they came with an invitation, who sent it.
export function RecordFacts({
  slug,
  member: { joinedAt, invitedBy },
}: {
  slug: string
  member: Member
}) {
  const { t, i18n } = useTranslation('team')
  const joined = new Date(joinedAt)

  return (
    <Facts
      items={[
        {
          term: t('record.joined'),
          details: (
            <Hint content={timeAgo(joined, { language: i18n.language, now: new Date() })}>
              <RecordName>
                <time dateTime={joined.toISOString()}>{mediumDate(joined, i18n.language)}</time>
              </RecordName>
            </Hint>
          ),
        },
        ...(invitedBy
          ? [
              {
                term: t('invitation.invited_by'),
                details: <Inviter slug={slug} inviter={invitedBy} />,
              },
            ]
          : []),
      ]}
    />
  )
}
