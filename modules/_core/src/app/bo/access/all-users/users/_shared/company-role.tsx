import { Text } from '@workampo/ui/content'
import { useTranslation } from 'react-i18next'
import { Row } from '../../../../../web/_shared/layout/_shared/row'
import { RoleIcons } from '../../../../../web/_shared/roles/role-badge/role-badge.role-icons'

// The strongest role of an account in a company, under the company's name; who has none has no access there.
export function CompanyRole({ roleKey }: { roleKey: string | null }) {
  const { t } = useTranslation(['backoffice', 'companies'])

  return (
    <Text as="div" size="xs" tone="muted">
      {roleKey ? (
        <Row gap="xs">
          {RoleIcons[roleKey]}
          {t(`companies:shell.roles.${roleKey}`, { defaultValue: roleKey })}
        </Row>
      ) : (
        t('users.no_access')
      )}
    </Text>
  )
}
