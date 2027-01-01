import { createLink } from '@tanstack/react-router'
import { PillLink } from '@workampo/ui/actions'
import { Trans, useTranslation } from 'react-i18next'
import type { useCompanyContext } from '#app/use-cases/companies/workspace/read-context/read-context.hook'
import { RoleIcons } from '../../../_shared/roles/role-badge/role-badge.role-icons'

const RouterPillLink = createLink(PillLink)

type Access = NonNullable<NonNullable<ReturnType<typeof useCompanyContext>['data']>['access']>

// The person's role and where, under the greeting: a way to what each role can do.
export function CompanyHomeRole({ slug, access }: { slug: string; access: Access }) {
  const { t } = useTranslation('companies')
  const { unit, more } = access
  const role = t(`shell.roles.${access.role}`)
  const whole = access.role === 'owner' ? 'owner_of_all' : 'role_in_all'

  return (
    <RouterPillLink
      to="/c/$slug/roles"
      params={{ slug }}
      icon={RoleIcons[access.role]}
      tip={t('company_home.role_tooltip')}
    >
      {unit === null ? (
        t(`company_home.${whole}`, { role })
      ) : (
        <Trans
          t={t}
          i18nKey="company_home.role_in"
          values={{ role, unit }}
          components={{ name: <bdi /> }}
        />
      )}
      {more > 0 && ` ${t('company_home.more', { count: more })}`}
    </RouterPillLink>
  )
}
