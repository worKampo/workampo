import { useRouter, useRouterState } from '@tanstack/react-router'
import { NavSection } from '@workampo/ui/layout'
import type { ReactNode } from 'react'
import type { MenuPage } from '../../../../web/_shared/menu/_shared/menu-pages'
import { opensHere } from '../../../../web/_shared/menu/_shared/opens-here'

// A section of the backoffice's menu with its pages, as «Empresa» is in the app.
export function ShellSection({
  id,
  icon,
  label,
  pages,
  open,
  onOpenChange,
}: {
  id: string
  icon: ReactNode
  label: string
  pages: MenuPage[]
  open: boolean | undefined
  onOpenChange: (open: boolean) => void
}) {
  const router = useRouter()
  const pathname = useRouterState({ select: (state) => state.location.pathname })

  return (
    <NavSection
      id={id}
      icon={icon}
      label={label}
      options={pages.map(({ to, label: name }) => ({
        href: to,
        label: name,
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
