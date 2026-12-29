import { getRouteApi, notFound } from '@tanstack/react-router'
import { Text } from '@workampo/ui/content'
import { Matrix } from '@workampo/ui/data'
import { Page } from '@workampo/ui/layout'
import { Trans, useTranslation } from 'react-i18next'
import { errorKeyOf } from '#app/use-cases/_shared/error-key/error-key'
import { useRoles } from '#app/use-cases/companies/roles/list-roles/list-roles.hook'
import { useCompanyContext } from '#app/use-cases/companies/workspace/read-context/read-context.hook'
import { ROLES_BY_STRENGTH } from '#domain/companies/roles/strongest-role/strongest-role'
import { useDocumentTitle } from '../../../_shared/document-title/document-title'
import { LoadError } from '../../../_shared/load-error'
import { RouterTextLink } from '../../../_shared/router/_shared/router-text-link'
import { usePageTab } from '../../../_shared/tabs/page-tab/page-tab.hook'
import { useRoleMatrix } from '../_shared/role-matrix/role-matrix.hook'

const rolesRoute = getRouteApi('/c/$slug/roles')

// Empresa › Roles: what each role can do, only to read, for everyone in the company. On touch it shows one role, the
// one in the address.
export function RolesPage() {
  const { t } = useTranslation('roles')
  const { t: tc } = useTranslation('companies')
  const { slug } = rolesRoute.useParams()
  const roles = useRoles(slug)
  const matrix = useRoleMatrix(roles.data?.items ?? [])
  const seesPeople = useCompanyContext(slug).data?.seesPeople
  const [role = 'admin', setRole] = usePageTab()
  const title = t('page.title')
  useDocumentTitle(title)

  if (errorKeyOf(roles.error) === 'companies:errors.not_found') throw notFound()
  const loadError = roles.isError && (
    <LoadError
      title={t('page.load_error')}
      detail={t('page.load_error_detail')}
      error={roles.error}
      onRetry={() => void roles.refetch()}
    />
  )
  if (!roles.data) return <Page title={title}>{loadError}</Page>

  return (
    <Page title={title}>
      <Matrix
        {...matrix}
        columns={ROLES_BY_STRENGTH.map((id) => ({
          id,
          name: tc(`shell.roles.${id}`),
          description: t(`about.${id}`),
        }))}
        column={role}
        onColumnChange={setRole}
      />
      <Text size="xs" tone="muted">
        {t('page.same')}{' '}
        {seesPeople && (
          <Trans
            t={t}
            i18nKey="page.from_team"
            components={{ team: <RouterTextLink to="/c/$slug/team" params={{ slug }} /> }}
          />
        )}
      </Text>
      {loadError}
    </Page>
  )
}
