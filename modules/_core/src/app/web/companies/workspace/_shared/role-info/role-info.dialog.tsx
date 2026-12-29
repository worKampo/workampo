import { Link } from '@tanstack/react-router'
import { Button, buttonClassName } from '@workampo/ui/actions'
import { Text } from '@workampo/ui/content'
import { MatrixList } from '@workampo/ui/data'
import { PlainDialog } from '@workampo/ui/overlays'
import { useTranslation } from 'react-i18next'
import { useRoles } from '#app/use-cases/companies/roles/list-roles/list-roles.hook'
import type { Role } from '#domain/companies/roles/strongest-role/strongest-role'
import { LoadError } from '../../../../_shared/load-error'
import { RecordSkeleton } from '../../../../_shared/record/_shared/record-skeleton'
import { useRoleMatrix } from '../role-matrix/role-matrix.hook'

// What one role can do, from where Empresa › Roles takes it. The way to that page opens another tab: under the dialog
// there may be something half written.
export function RoleInfoDialog({
  slug,
  role,
  onClose,
}: {
  slug: string
  role: Role
  onClose: () => void
}) {
  const { t } = useTranslation('roles')
  const roles = useRoles(slug)
  const matrix = useRoleMatrix(roles.data?.items ?? [])

  return (
    <PlainDialog
      title={t(`info.${role}`)}
      closeLabel={t('info.close')}
      onCancel={onClose}
      actions={
        <>
          <Link
            to="/c/$slug/roles"
            params={{ slug }}
            // The first tab of the page adds nothing to its address.
            search={(role === 'admin' ? {} : { tab: role }) as never}
            target="_blank"
            aria-label={t('info.all_new_tab')}
            className={`${buttonClassName({ variant: 'quiet' })} sm:me-auto`}
          >
            {t('info.all')}
          </Link>
          <Button variant="secondary" onClick={onClose}>
            {t('info.close')}
          </Button>
        </>
      }
    >
      <Text size="xs" tone="muted">
        {t(`about.${role}`)}
      </Text>
      {roles.data && <MatrixList {...matrix} column={role} heading="h3" />}
      {!roles.data && roles.isError && (
        <LoadError
          title={t('page.load_error')}
          detail={t('page.load_error_detail')}
          error={roles.error}
          busy={roles.isFetching}
          onRetry={() => void roles.refetch()}
        />
      )}
      {!roles.data && !roles.isError && <RecordSkeleton label={t('info.loading')} />}
    </PlainDialog>
  )
}
