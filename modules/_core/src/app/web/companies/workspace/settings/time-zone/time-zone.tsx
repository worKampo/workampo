import { Text } from '@workampo/ui/content'
import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { useUpdateCompany } from '#app/use-cases/companies/settings/update-company/update-company.hook'
import {
  type Country,
  isTimeZoneOf,
  type TimeZone,
  timeZonesOf,
} from '#domain/companies/countries/countries'
import { timeZoneKey } from '../../../../_shared/history-names'
import { CardRow } from '../../../../_shared/layout/_shared/card-row'
import { Ends } from '../../../../_shared/layout/_shared/ends'
import { Stack } from '../../../../_shared/layout/_shared/stack'
import type { SavedDatum } from '../../_shared/saved-field/saved-field.hook'
import { SavedSelect } from '../../_shared/saved-field/saved-field.select'

// The zone that decides what day is today in the company, one of its country's. The country itself is not shown: with
// only one there is nothing to choose.
export function CompanyTimeZone({
  slug,
  country,
  timeZone,
}: {
  slug: string
  country: Country
  timeZone: TimeZone
}) {
  const { t } = useTranslation(['settings', 'companies'])
  const update = useUpdateCompany(slug)
  const help = useId()

  const send = async (
    chosen: string,
    from: string | null,
  ): Promise<SavedDatum | { error: string }> => {
    if (!isTimeZoneOf(country, chosen)) return { error: t('time_zone.failed') }
    await update.mutateAsync({
      change: { timeZone: chosen },
      edited: { shown: (company) => company.timeZone, from, mine: chosen },
    })

    return {}
  }

  return (
    <CardRow>
      <Ends>
        <Stack gap="xs">
          <Text>{t('time_zone.label')}</Text>
          <Text id={help} size="xs" tone="muted">
            {t('time_zone.help')}
          </Text>
        </Stack>
        <SavedSelect
          slug={slug}
          compact
          label={t('time_zone.label')}
          aria-describedby={help}
          value={timeZone}
          options={timeZonesOf(country).map((zone) => {
            const key = timeZoneKey(zone)

            return { key: zone, label: key ? t(key) : zone }
          })}
          change={(chosen) => ({
            send: (from) => send(chosen, from),
            saved: t('time_zone.saved'),
            failure: () => t('time_zone.failed'),
          })}
          retry
          labels={{ saved: t('time_zone.done') }}
        />
      </Ends>
    </CardRow>
  )
}
