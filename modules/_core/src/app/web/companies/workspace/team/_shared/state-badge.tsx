import { useTranslation } from 'react-i18next'
import type { MemberState } from '#domain/companies/members-list'
import { Badge } from '../../../../_shared/layout/_shared/badge'

const TONES = { active: 'positive', suspended: 'plain', invited: 'info' } as const

// How someone is in the company: in it, turned off, or invited and yet to join.
export function StateBadge({ state }: { state: MemberState }) {
  const { t } = useTranslation('team')

  return (
    <Badge tone={TONES[state]} dot>
      {t(`states.${state}`)}
    </Badge>
  )
}
