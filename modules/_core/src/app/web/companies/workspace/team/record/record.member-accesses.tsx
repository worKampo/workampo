import { useTranslation } from 'react-i18next'
import type { Member } from '#app/use-cases/companies/members/person-summary/person-summary.record.hook'
import { useAccessChanges } from './record.access-changes.hook'
import { RecordAccesses } from './record.accesses'

export type AccessReader = 'own' | 'owner' | 'manager' | 'unknown'

const HELP = {
  own: 'record.own_help',
  owner: 'record.owner_help',
  manager: 'record.sum_help',
  unknown: 'record.sum_help',
} as const

// «Accesos» of a person. Whoever sees them manages them, but nobody changes their own nor the owner's: those are only read.
export function MemberAccesses({
  slug,
  member,
  reader,
}: {
  slug: string
  member: Member
  reader: AccessReader
}) {
  const { t } = useTranslation('team')
  const editing = useAccessChanges({ slug, member })

  return (
    <RecordAccesses
      slug={slug}
      title={t('record.accesses')}
      lead={t('record.accesses_lead')}
      accesses={member.roles}
      help={t(HELP[reader])}
      editing={reader === 'manager' ? editing : undefined}
    />
  )
}
