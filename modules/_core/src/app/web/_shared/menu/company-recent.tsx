import { useRouter, useRouterState } from '@tanstack/react-router'
import { RecentItem, RecentSection, useRecentPages } from '@workampo/ui/layout'
import { type ReactNode, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { type CompanyEntry, type CompanyRole, useCompanyPages } from './company-section'
import { type MenuPage, pageAt } from './menu-pages'

const SHOWN = 3

type Row = { id: string; href: string; label: string; icon: ReactNode; open: () => void }

// «Recientes»: the last pages the person opened in this company, as the menu names them, without Inicio nor the
// page they are on, and only those they can open now. Opening a page of the menu writes it down after it renders;
// a record or a drawer inside a page counts as the page. Kept in the browser, per area, company and person.
function useCompanyRecent({
  slug,
  role,
  scope,
  entries,
}: {
  slug: string
  role: CompanyRole
  scope: string
  entries?: CompanyEntry[] | undefined
}): Row[] {
  const router = useRouter()
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const pages = useCompanyPages(role, entries)
  const { ids, visit } = useRecentPages(scope)

  const hrefOf = (to: string) => router.buildLocation({ to, params: { slug } }).href
  const here = pageAt(pages, { pathname, hrefOf })
  const hereId = here?.id

  useEffect(() => {
    if (hereId) visit(hereId)
  }, [hereId, visit])

  const byId = new Map(pages.map((page): [string, MenuPage] => [page.id, page]))
  const rows: Row[] = []
  for (const id of ids) {
    const page = byId.get(id)
    if (!page || id === hereId) continue
    rows.push({
      id,
      href: hrefOf(page.to),
      label: page.recentLabel ?? page.label,
      icon: page.icon,
      open: () => void router.navigate({ to: page.to, params: { slug } }),
    })
    if (rows.length === SHOWN) break
  }
  return rows
}

// A component of its own, not a hook of the shell: following the path re-renders it at every navigation, which the
// shell around it must not (a sign-out leaving the page re-rendered the account menu mid-save). The sidebar and the
// side menu each have one; the second reads what the first wrote.
export function CompanyRecent({
  slug,
  role,
  scope,
  entries,
}: {
  slug: string
  role: CompanyRole
  scope: string
  entries?: CompanyEntry[] | undefined
}) {
  const { t } = useTranslation('companies')
  const rows = useCompanyRecent({ slug, role, scope, entries })

  return (
    <RecentSection label={t('shell.recent')}>
      {rows.map((row) => (
        <RecentItem
          key={row.id}
          href={row.href}
          icon={row.icon}
          label={row.label}
          onClick={(event) => {
            // A modified click or a middle button is the browser's: another tab.
            if (event.defaultPrevented || event.button !== 0) return
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
            event.preventDefault()
            row.open()
          }}
        />
      ))}
    </RecentSection>
  )
}
