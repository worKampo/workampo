import { useRouter, useRouterState } from '@tanstack/react-router'
import { NavSection } from '@workampo/ui/layout'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { opensHere } from '../../../../web/_shared/menu/_shared/opens-here'
import type { SectionPage } from './shell.sections.hook'

// A section of the backoffice's menu with its pages, as «Empresa» is in the app, and how many wait in them.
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
  pages: SectionPage[]
  open: boolean | undefined
  onOpenChange: (open: boolean) => void
}) {
  const { t } = useTranslation('backoffice')
  const router = useRouter()
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const countOf = (waiting = 0) =>
    waiting > 0 ? { value: waiting, label: t('asking.count', { count: waiting }) } : undefined

  return (
    <NavSection
      id={id}
      icon={icon}
      label={label}
      options={pages.map(({ to, label: name, waiting }) => ({
        href: to,
        label: name,
        count: countOf(waiting),
        current: pathname === to || pathname.startsWith(`${to}/`),
        onClick: (event) => {
          if (!opensHere(event)) return
          event.preventDefault()
          void router.navigate({ to })
        },
      }))}
      count={countOf(pages.reduce((total, { waiting = 0 }) => total + waiting, 0))}
      open={open}
      onOpenChange={onOpenChange}
    />
  )
}
