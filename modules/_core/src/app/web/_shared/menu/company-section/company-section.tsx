import { useRouter, useRouterState } from '@tanstack/react-router'
import { NavSection } from '@workampo/ui/layout'
import type { ParseKeys } from 'i18next'
import { useTranslation } from 'react-i18next'
import type { useCompanyContext } from '#app/use-cases/companies/workspace/read-context/read-context.hook'
import { CoreMenuIcons } from '../_shared/core-menu-icons'
import type { MenuPage } from '../_shared/menu-pages'

export type CompanyRole = NonNullable<ReturnType<typeof useCompanyContext>['data']>['role']

// A page of the «Empresa» section. `label` is a key of the `companies` texts; `to` is a path of the
// company (`/c/$slug/...`); `canOpen` says which roles see it. `recentLabel` is its key for «Recientes» when
// `label` needs the section to be told apart («Ajustes» -> «Ajustes de Empresa»).
export type CompanyEntry = {
  key: string
  label: ParseKeys<'companies'>
  recentLabel?: ParseKeys<'companies'>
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

// Estructura is open to every role (what a role cannot change it only reads), also a member with access only
// below the company (role null). Historial is the owners' and the administrators' of the whole company (ticket #462):
// who only administers a unit has no role here. A section with no page the person can open draws nothing.
const companyEntries: CompanyEntry[] = [
  {
    key: 'structure',
    label: 'shell.pages.structure',
    to: '/c/$slug/structure',
    canOpen: () => true,
  },
  {
    key: 'history',
    label: 'shell.pages.history',
    to: '/c/$slug/history',
    canOpen: (role) => role === 'owner' || role === 'admin',
  },
]

const rank = (key: string) => {
  const index = (COMPANY_ENTRY_ORDER as readonly string[]).indexOf(key)
  return index === -1 ? COMPANY_ENTRY_ORDER.length : index
}

const openable = (entries: CompanyEntry[], role: CompanyRole) =>
  entries.filter((entry) => entry.canOpen(role)).sort((a, b) => rank(a.key) - rank(b.key))

/** The pages of «Empresa» this role can open, for «Recientes». */
export function useCompanyPages(
  role: CompanyRole,
  entries: CompanyEntry[] = companyEntries,
): MenuPage[] {
  const { t } = useTranslation('companies')
  return openable(entries, role).map((entry) => ({
    id: `company.${entry.key}`,
    to: entry.to,
    label: t(entry.label),
    ...(entry.recentLabel && { recentLabel: t(entry.recentLabel) }),
  }))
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

  const options = openable(entries, role).map((entry) => {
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
