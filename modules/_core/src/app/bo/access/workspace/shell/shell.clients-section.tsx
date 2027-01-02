import { useRouter, useRouterState } from '@tanstack/react-router'
import { NavSection } from '@workampo/ui/layout'
import { useTranslation } from 'react-i18next'
import { CoreMenuIcons } from '../../../../web/_shared/menu/_shared/core-menu-icons'
import type { MenuPage } from '../../../../web/_shared/menu/_shared/menu-pages'
import { opensHere } from '../../../../web/_shared/menu/_shared/opens-here'

// The pages about worKampo's customers, open to everyone of the team; «Recientes» takes them from here too.
export function useClientsPages(): MenuPage[] {
  const { t } = useTranslation('backoffice')

  return [
    { id: 'clients.companies', to: '/companies', label: t('companies.title') },
    { id: 'clients.users', to: '/users', label: t('users.title') },
  ]
}

// «Clientes», a section of the menu as «Empresa» is in the app.
export function ClientsSection({
  pages,
  open,
  onOpenChange,
}: {
  pages: MenuPage[]
  open: boolean | undefined
  onOpenChange: (open: boolean) => void
}) {
  const { t } = useTranslation('backoffice')
  const router = useRouter()
  const pathname = useRouterState({ select: (state) => state.location.pathname })

  return (
    <NavSection
      id="clients"
      icon={CoreMenuIcons.company}
      label={t('menu.clients')}
      options={pages.map(({ to, label }) => ({
        href: to,
        label,
        current: pathname === to || pathname.startsWith(`${to}/`),
        onClick: (event) => {
          if (!opensHere(event)) return
          event.preventDefault()
          void router.navigate({ to })
        },
      }))}
      open={open}
      onOpenChange={onOpenChange}
    />
  )
}
