import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import {
  type PendingRequests,
  usePendingRequests,
} from '#app/use-cases/companies/backoffice/platform-settings/pending-requests/pending-requests.hook'
import { CoreMenuIcons } from '../../../../web/_shared/menu/_shared/core-menu-icons'
import type { MenuPage } from '../../../../web/_shared/menu/_shared/menu-pages'

// `waiting`: how many wait for an answer in that page.
export type SectionPage = MenuPage & { waiting?: number | undefined }
type Section = { id: string; icon: ReactNode; label: string; pages: SectionPage[] }

// What the backoffice's menu holds, open to everyone of the team: the pages about worKampo's customers and those about
// the platform itself. «Recientes» takes them from here too.
export function useShellSections(): Section[] {
  const { t } = useTranslation('backoffice')
  const { companies, people }: Partial<PendingRequests> = usePendingRequests().data ?? {}

  return [
    {
      id: 'clients',
      icon: CoreMenuIcons.company,
      label: t('menu.clients'),
      pages: [
        {
          id: 'clients.companies',
          to: '/companies',
          label: t('companies.title'),
          waiting: companies?.count,
        },
        { id: 'clients.users', to: '/users', label: t('users.title'), waiting: people?.count },
      ],
    },
    {
      id: 'platform',
      icon: CoreMenuIcons.platform,
      label: t('menu.platform'),
      pages: [{ id: 'platform.settings', to: '/settings', label: t('platform_settings.title') }],
    },
  ]
}
