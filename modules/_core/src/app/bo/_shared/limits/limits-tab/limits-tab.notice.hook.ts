import { useTranslation } from 'react-i18next'
import type { LimitUse } from '#app/use-cases/companies/backoffice/platform-settings/company-limits/company-limits.hook'

// What the tab «Límites» says without opening it: that they ask for more, which waits for an answer or, if
// not, that something is full or near its limit.
export function useLimitsNotice(limits: LimitUse[] | undefined) {
  const { t } = useTranslation('backoffice')
  const has = (level: LimitUse['level']) => limits?.some((limit) => limit.level === level)

  if (limits?.some(({ request }) => request))
    return { tone: 'info' as const, text: t('platform_settings.limits.asked_notice') }
  if (has('full'))
    return { tone: 'danger' as const, text: t('platform_settings.limits.full_notice') }
  if (has('near'))
    return { tone: 'warning' as const, text: t('platform_settings.limits.near_notice') }

  return undefined
}
