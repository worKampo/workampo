import { useTranslation } from 'react-i18next'
import type { CompanyState } from '#domain/companies/all-companies-list'
import { Badge } from '../../../../../web/_shared/layout/_shared/badge'

const TONES = { active: 'positive', deleting: 'plain' } as const

// How a company is: in use, or being deleted by its owner.
export function StateBadge({ state }: { state: CompanyState }) {
  const { t } = useTranslation('backoffice')

  return (
    <Badge tone={TONES[state]} dot>
      {t(`companies.states.${state}`)}
    </Badge>
  )
}
