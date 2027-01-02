import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { CoreMenuIcons } from '../../../../web/_shared/menu/_shared/core-menu-icons'
import type { MenuPage } from '../../../../web/_shared/menu/_shared/menu-pages'

type Section = { id: string; icon: ReactNode; label: string; pages: MenuPage[] }

// What the backoffice's menu holds, open to everyone of the team: the pages about worKampo's customers and those about
// the platform itself. «Recientes» takes them from here too.
export function useShellSections(): Section[] {
  const { t } = useTranslation('backoffice')

  return [
    {
      id: 'clients',
      icon: CoreMenuIcons.company,
      label: t('menu.clients'),
      pages: [
        { id: 'clients.companies', to: '/companies', label: t('companies.title') },
        { id: 'clients.users', to: '/users', label: t('users.title') },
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
