import { CardList } from '@workampo/ui/content'
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import type { useCompanyLimits } from '#app/use-cases/companies/backoffice/platform-settings/company-limits/company-limits.hook'
import type { SettingRow } from '#app/use-cases/companies/backoffice/platform-settings/list-settings/list-settings.hook'
import { Row } from '../../../../web/_shared/layout/_shared/row'
import { Stack } from '../../../../web/_shared/layout/_shared/stack'
import { LoadError } from '../../../../web/_shared/load-error'
import { RecordButton } from '../../../../web/_shared/record/_shared/record-button'
import { RecordSkeleton } from '../../../../web/_shared/record/_shared/record-skeleton'
import { RecordSection } from '../../../../web/_shared/record/record-section/record-section'
import { useRetry } from '../../../../web/_shared/retry.hook'
import { ChangeDialog } from '../dialogs/change-dialog'
import { ExceptionDialog } from '../dialogs/exception-dialog'
import { KeepDialog } from '../dialogs/keep-dialog'
import { RemoveDialog } from '../dialogs/remove-dialog'
import { useLimitChanges } from './limits-tab.changes.hook'
import { Limit } from './limits-tab.limit'

// «Límites», the last tab of the record of a company or a person: what they use of each and the figure that applies to
// them. Changing one is the same here as in Configuración: the same dialogs, whoever of the team it is. The link opens
// it with only the exceptions of the company; of a person, whole, since that list has no such filter.
export function LimitsTab({
  owner,
  limits,
}: {
  owner: Pick<SettingRow, 'company' | 'person'>
  limits: ReturnType<typeof useCompanyLimits>
}) {
  const { t } = useTranslation('backoffice')
  const content = useRef<HTMLDivElement>(null)
  const retry = useRetry(limits, () => content.current)
  const changes = useLimitChanges(owner)
  const { asked } = changes
  const { data } = limits
  const isChange = asked?.act === 'change' || asked?.act === 'raise'
  const figure = asked?.act === 'raise' ? asked.limit.request?.asked : undefined

  return (
    <Stack ref={content} gap="lg" tabIndex={-1}>
      {retry.failure && (
        <LoadError
          title={t('platform_settings.limits.load_error')}
          detail={t('platform_settings.load_error_detail')}
          error={retry.failure.error}
          {...retry.notice}
        />
      )}
      {!data && !retry.failure && <RecordSkeleton label={t('platform_settings.limits.loading')} />}
      {data && (
        <RecordSection
          title={t('platform_settings.limits.title')}
          lead={t('platform_settings.limits.lead')}
          action={
            <Row fixed>
              <RecordButton
                // The typed addresses are the app's, which has no such page.
                to={'/settings' as string}
                search={(owner.company ? { 'f.company': owner.company.id } : {}) as never}
                onwards
              >
                {t('platform_settings.limits.see_in_settings')}
              </RecordButton>
            </Row>
          }
        >
          <CardList>
            {data.map((limit) => (
              <Limit key={limit.key} limit={limit} onAsk={changes.ask} />
            ))}
          </CardList>
        </RecordSection>
      )}
      {isChange && asked.limit.for === 'all' && (
        <ExceptionDialog
          limit={asked.limit}
          owner={owner}
          figure={figure}
          onClose={changes.close}
          onDone={(value) => changes.changed(asked.limit, value)}
        />
      )}
      {isChange && asked.limit.for !== 'all' && (
        <ChangeDialog
          setting={asked.limit}
          figure={figure}
          onClose={changes.close}
          onDone={(value) => changes.changed(asked.limit, value)}
        />
      )}
      {asked?.act === 'keep' && asked.limit.request && (
        <KeepDialog
          limit={asked.limit}
          request={asked.limit.request}
          owner={owner}
          onClose={changes.close}
          onDone={() => changes.kept(asked.limit)}
        />
      )}
      {asked?.act === 'remove' && (
        <RemoveDialog
          setting={asked.limit}
          onClose={changes.close}
          onDone={() => changes.removed(asked.limit)}
        />
      )}
    </Stack>
  )
}
