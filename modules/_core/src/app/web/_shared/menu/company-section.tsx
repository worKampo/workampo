import { useRouter, useRouterState } from '@tanstack/react-router'
import { NavSection } from '@workampo/ui/layout'
import type { ParseKeys } from 'i18next'
import { useTranslation } from 'react-i18next'
import type { useCompanyContext } from '#app/use-cases/companies/workspace/read-context/read-context.hook'
import { CoreMenuIcons } from './core-menu-icons'

export type CompanyRole = NonNullable<ReturnType<typeof useCompanyContext>['data']>['role']

// A page of the «Empresa» section. `label` is a key of the `companies` texts; `to` is a path of the
// company (`/c/$slug/...`); `canOpen` says which roles see it.
export type CompanyEntry = {
  key: string
  label: ParseKeys<'companies'>
  to: string
  canOpen: (role: CompanyRole) => boolean
}

// The section's order, fixed here: each page's ticket adds its entry in this position and no other.
// Ajustes, Estructura, Equipo, Roles, Historial, then (after the MVP) Página pública.
const COMPANY_ENTRY_ORDER = [
  'settings',
  'structure',
  'team',
  'roles',
  'history',
  'public-page',
] as const

// No page of the section exists yet: with no entry the section draws nothing.
const companyEntries: CompanyEntry[] = []

const rank = (key: string) => {
  const index = (COMPANY_ENTRY_ORDER as readonly string[]).indexOf(key)
  return index === -1 ? COMPANY_ENTRY_ORDER.length : index
}

export function CompanySection({
  slug,
  role,
  open,
  onOpenChange,
  entries = companyEntries,
}: {
  slug: string
  role: CompanyRole
  open: boolean | undefined
  onOpenChange: (open: boolean) => void
  entries?: CompanyEntry[]
}) {
  const { t } = useTranslation('companies')
  const router = useRouter()
  const pathname = useRouterState({ select: (state) => state.location.pathname })

  const options = entries
    .filter((entry) => entry.canOpen(role))
    .sort((a, b) => rank(a.key) - rank(b.key))
    .map((entry) => {
      const href = router.buildLocation({ to: entry.to, params: { slug } }).href
      return {
        href,
        label: t(entry.label),
        current: pathname === href || pathname.startsWith(`${href}/`),
        onClick: (event: { preventDefault: () => void }) => {
          event.preventDefault()
          void router.navigate({ to: entry.to, params: { slug } })
        },
      }
    })

  return (
    <NavSection
      id="company"
      icon={CoreMenuIcons.company}
      label={t('shell.sections.company')}
      options={options}
      open={open}
      onOpenChange={onOpenChange}
    />
  )
}
