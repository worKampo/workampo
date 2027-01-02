import { useTranslation } from 'react-i18next'
import { useAccessChange } from '#app/use-cases/companies/members/change-access/change-access.hook'
import type { Member } from '#app/use-cases/companies/members/person-summary/person-summary.record.hook'
import { firstName } from '../../../../_shared/first-name/first-name'
import type { Giving } from './give-access/give-access.hook'
import { type RowChange, useAccessChanges } from './record.access-changes.hook'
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
  giving,
  startChange,
}: {
  slug: string
  member: Member
  reader: AccessReader
  giving: Giving
  startChange: () => RowChange
}) {
  const { t } = useTranslation('team')
  const { mutateAsync } = useAccessChange({ slug, userId: member.userId })
  const { give, ...editing } = useAccessChanges({
    slug,
    holder: {
      name: firstName(member),
      accesses: member.roles,
      onlyOne: member.hasOneAccess ? t('access.only_one') : undefined,
    },
    send: mutateAsync,
    startChange,
  })
  const manages = reader === 'manager'

  return (
    <RecordAccesses
      slug={slug}
      title={t('record.accesses')}
      lead={t('record.accesses_lead')}
      accesses={member.roles}
      help={t(HELP[reader])}
      editing={manages ? editing : undefined}
      adding={manages ? { giving, give } : undefined}
    />
  )
}
