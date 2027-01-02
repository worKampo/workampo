import { CopyLine } from '@workampo/ui/actions'
import { Avatar } from '@workampo/ui/content'
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import type { UserRow } from '#app/use-cases/access/backoffice/list-all-users/list-all-users.hook'
import { useUserRecord } from '#app/use-cases/access/backoffice/user-record/user-record.hook'
import { useCopy } from '../../../../../web/_shared/copy/copy.hook'
import { RouteDrawer } from '../../../../../web/_shared/drawer/route-drawer/route-drawer'
import { Stack } from '../../../../../web/_shared/layout/_shared/stack'
import { LoadError } from '../../../../../web/_shared/load-error'
import { DrawerAccess } from '../../../../../web/_shared/no-access/drawer-access/drawer-access'
import { RecordSkeleton } from '../../../../../web/_shared/record/_shared/record-skeleton'
import { useRetry } from '../../../../../web/_shared/retry.hook'
import { RecordCompanies } from './record.companies'
import { RecordFacts } from './record.facts'

// The record of an account, only to look at: since when, its language and its companies. `row` is what the list knows
// of it, which shows at once.
export function UserRecord({ id, row }: { id: string; row: UserRow | undefined }) {
  const { t } = useTranslation('backoffice')
  const record = useUserRecord(id)
  const { copyText } = useCopy()
  const content = useRef<HTMLDivElement>(null)
  const retry = useRetry(record, () => content.current)
  const { data } = record
  const known = record.isMissing ? undefined : (data ?? row)
  const name = known && (known.name || known.email)
  // The email goes under the name or, without one, is the title: its copy goes with it.
  const copy = known && {
    label: t('users.record.copy_email'),
    onCopy: () => void copyText(known.email, t('users.record.email_copied')),
  }

  return (
    <RouteDrawer
      param="user"
      type="record"
      readOnly
      title={name ?? t('users.record.title')}
      avatar={name !== undefined && <Avatar kind="person" name={name} size="lg" />}
      meta={known?.name && copy && <CopyLine {...copy}>{known.email}</CopyLine>}
      titleCopy={known?.name ? undefined : copy}
    >
      {record.isMissing ? (
        <DrawerAccess kind="not_found" place={t('shell.name')} />
      ) : (
        <Stack ref={content} gap="lg" tabIndex={-1}>
          {retry.failure && (
            <LoadError
              title={t('users.record.load_error')}
              detail={t('users.load_error_detail')}
              error={retry.failure.error}
              {...retry.notice}
            />
          )}
          {!data && !retry.failure && <RecordSkeleton label={t('users.record.loading')} />}
          {data && (
            <>
              <RecordFacts user={data} />
              <RecordCompanies companies={data.companies} />
            </>
          )}
        </Stack>
      )}
    </RouteDrawer>
  )
}
