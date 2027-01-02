import { useRouter, useRouterState } from '@tanstack/react-router'
import { NavSection } from '@workampo/ui/layout'
import type { ParseKeys } from 'i18next'
import type { MouseEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { useCompanyContext } from '#app/use-cases/companies/workspace/read-context/read-context.hook'
import { CoreMenuIcons } from '../_shared/core-menu-icons'
import type { MenuPage } from '../_shared/menu-pages'
import { opensHere } from '../_shared/opens-here'

type CompanyContext = NonNullable<ReturnType<typeof useCompanyContext>['data']>

// What the company's context says of the person looking: all a page needs to know whether it opens for them.
export type CompanyViewer = Pick<CompanyContext, 'role' | 'seesPeople'>

// A page of the «Empresa» section. `label` is a key of the `companies` texts; `to` is a path of the
// company (`/c/$slug/...`); `canOpen` says who sees it. `recentLabel` is its key for «Recientes» when
// `label` needs the section to be told apart («Configuración» -> «Configuración de Empresa»).
export type CompanyEntry = {
  key: string
  label: ParseKeys<'companies'>
  recentLabel?: ParseKeys<'companies'>
  to: string
  /** The page «Empresa» itself opens, wherever it is in the list. */
  isLanding?: true
  canOpen: (viewer: CompanyViewer) => boolean
}

// The section's order, fixed here: each page's ticket adds its entry in this position and no other.
// Configuración, Estructura, Equipo, Historial, Facturación, Roles and Página pública, as the first steps of a company
// go (ticket #830). In the other sections Configuración is the last one. Whatever else offers the pages
// of the section («Recientes», a command palette when there is one) takes them from here, never a list of its own.
const COMPANY_ENTRY_ORDER = [
  'settings',
  'structure',
  'team',
  'history',
  'billing',
  'roles',
  'public-page',
] as const

// Estructura is open to every role (what a role cannot change it only reads), also a member with access only
// below the company (role null). So is Roles (ticket #408). Equipo opens for whoever sees the people of some unit (ticket #410). Historial and Configuración are the owners' and the administrators' of the whole company (tickets #462, #303):
// who only administers a unit has no role here. A section with no page the person can open draws nothing.
const companyEntries: CompanyEntry[] = [
  {
    key: 'settings',
    label: 'shell.pages.settings',
    recentLabel: 'shell.pages.settings_recent',
    to: '/c/$slug/settings',
    canOpen: ({ role }) => role === 'owner' || role === 'admin',
  },
  {
    key: 'structure',
    label: 'shell.pages.structure',
    to: '/c/$slug/structure',
    isLanding: true,
    canOpen: () => true,
  },
  {
    key: 'team',
    label: 'shell.pages.team',
    to: '/c/$slug/team',
    canOpen: ({ seesPeople }) => seesPeople,
  },
  {
    key: 'history',
    label: 'shell.pages.history',
    to: '/c/$slug/history',
    canOpen: ({ role }) => role === 'owner' || role === 'admin',
  },
  {
    key: 'roles',
    label: 'shell.pages.roles',
    to: '/c/$slug/roles',
    canOpen: () => true,
  },
]

const rank = (key: string) => {
  const index = (COMPANY_ENTRY_ORDER as readonly string[]).indexOf(key)
  return index === -1 ? COMPANY_ENTRY_ORDER.length : index
}

const openable = (entries: CompanyEntry[], viewer: CompanyViewer) =>
  entries.filter((entry) => entry.canOpen(viewer)).sort((a, b) => rank(a.key) - rank(b.key))

/** The pages of «Empresa» this person can open, for «Recientes». */
export function useCompanyPages(
  viewer: CompanyViewer,
  entries: CompanyEntry[] = companyEntries,
): MenuPage[] {
  const { t } = useTranslation('companies')
  return openable(entries, viewer).map((entry) => ({
    id: `company.${entry.key}`,
    to: entry.to,
    label: t(entry.label),
    ...(entry.recentLabel && { recentLabel: t(entry.recentLabel) }),
  }))
}

export function CompanySection({
  slug,
  viewer,
  open,
  onOpenChange,
  entries = companyEntries,
}: {
  slug: string
  viewer: CompanyViewer
  open: boolean | undefined
  onOpenChange: (open: boolean) => void
  entries?: CompanyEntry[]
}) {
  const { t } = useTranslation('companies')
  const router = useRouter()
  const pathname = useRouterState({ select: (state) => state.location.pathname })

  const options = openable(entries, viewer).map((entry) => {
    const href = router.buildLocation({ to: entry.to, params: { slug } }).href
    return {
      href,
      label: t(entry.label),
      landing: entry.isLanding ?? false,
      current: pathname === href || pathname.startsWith(`${href}/`),
      onClick: (event: MouseEvent) => {
        if (!opensHere(event)) return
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
