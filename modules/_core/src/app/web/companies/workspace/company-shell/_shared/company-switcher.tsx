import { useNavigate } from '@tanstack/react-router'
import { Avatar } from '@workampo/ui/content'
import { CompanySwitcher, type CompanySwitcherRow } from '@workampo/ui/layout'
import { type MouseEvent, type ReactNode, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { inAppPath } from '../../../../_shared/router/in-app-path/in-app-path'
import { useCompanyPicker } from '../../../selection/company-picker/company-picker.hook'

// The company of the header as a menu of my companies. The list is asked for when the menu opens,
// unless an earlier screen left it cached.
export function CompanyShellSwitcher({
  slug,
  name,
  tooltip,
}: {
  slug: string
  name: string
  tooltip: ReactNode
}) {
  const { t, i18n } = useTranslation('companies')
  const navigate = useNavigate()
  const [asked, setAsked] = useState(false)
  const { companies, isPending, isError, refetch } = useCompanyPicker(i18n.language, {
    enabled: asked,
    retry: false,
  })

  const rows: CompanySwitcherRow[] | undefined = companies?.map((company) => {
    const local = inAppPath(company.url)

    return {
      key: company.slug,
      name: company.name,
      role: company.role ? t(`shell.roles.${company.role}`) : undefined,
      avatar: <Avatar kind="company" name={company.name} />,
      current: company.slug === slug,
      // Our own origin goes through the router (its own Inicio); another origin is the company's address.
      href: local ? `/c/${encodeURIComponent(company.slug)}` : company.url,
      // A plain click is the router's; Ctrl, Shift, the middle button and the like stay the browser's.
      onClick: local
        ? (event: MouseEvent<HTMLAnchorElement>) => {
            if (
              event.button !== 0 ||
              event.metaKey ||
              event.ctrlKey ||
              event.shiftKey ||
              event.altKey
            )
              return
            event.preventDefault()
            void navigate({ to: '/c/$slug', params: { slug: company.slug } })
          }
        : undefined,
    }
  })

  return (
    <CompanySwitcher
      avatar={<Avatar kind="company" name={name} />}
      name={name}
      tooltip={tooltip}
      labels={{
        list: t('shell.switch_company'),
        search: t('shell.switcher.search'),
        noMatch: t('shell.switcher.no_match'),
        loadError: t('shell.switcher.load_error'),
        retry: t('shell.switcher.retry'),
      }}
      rows={rows}
      loading={asked && isPending}
      error={isError}
      onRetry={() => void refetch()}
      onOpenChange={(open) => open && setAsked(true)}
    />
  )
}
