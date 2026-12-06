import { createLink, getRouteApi, Outlet } from '@tanstack/react-router'
import { Avatar } from '@workampo/ui/content'
import { AppShell, CompanyLink, NavItem, TopbarCompany } from '@workampo/ui/layout'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSignOut } from '#app/use-cases/access/session/sign-out/sign-out.hook'
import { useCompanyContext } from '#app/use-cases/companies/workspace/read-context/read-context.hook'
import { AccountMenu } from '../../../_shared/account-menu/account-menu'
import { DocumentTitleProvider } from '../../../_shared/document-title/document-title'
import { AboutMenu } from './about-menu'

const workspaceRoute = getRouteApi('/c/$slug')
const RouterCompanyLink = createLink(CompanyLink)
const RouterNavItem = createLink(NavItem)

const SIDEBAR_KEY = 'workampo:sidebar'

// Kept per browser; a browser that refuses storage still folds the menu for this visit.
function useRail() {
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(SIDEBAR_KEY) === 'rail'
    } catch {
      return false
    }
  })
  const change = (next: boolean) => {
    setCollapsed(next)
    try {
      localStorage.setItem(SIDEBAR_KEY, next ? 'rail' : 'expanded')
    } catch {}
  }
  return [collapsed, change] as const
}

export function CompanyShell() {
  const { t } = useTranslation('companies')
  const { slug } = workspaceRoute.useParams()
  const { menu } = workspaceRoute.useRouteContext()
  const { data: company } = useCompanyContext(slug)
  const [collapsed, setCollapsed] = useRail()
  const signOut = useSignOut()

  // The loader cached the context before the shell renders.
  if (!company) return null

  const avatar = <Avatar kind="company" name={company.name} />

  return (
    <DocumentTitleProvider company={company.name}>
      <AppShell
        labels={{
          skipToContent: t('shell.skip_to_content'),
          navigation: t('shell.main_nav'),
          openNav: t('shell.open_nav'),
          closeNav: t('shell.close_nav'),
          navDialog: t('shell.nav_dialog'),
          collapse: t('shell.collapse'),
          expand: t('shell.expand'),
          pin: t('shell.pin'),
        }}
        collapsed={collapsed}
        onCollapsedChange={setCollapsed}
        company={
          <RouterCompanyLink
            to="/companies"
            aria-description={t('shell.switch_company')}
            avatar={avatar}
            name={company.name}
            meta={t(`shell.roles.${company.role}`)}
          />
        }
        nav={menu.map(({ module, Items }) => (
          <Items key={module} slug={slug} NavLink={RouterNavItem} />
        ))}
        user={
          <>
            <AboutMenu />
            <AccountMenu signOut={signOut} />
          </>
        }
        topbar={<TopbarCompany avatar={avatar} name={company.name} />}
      >
        <Outlet />
      </AppShell>
    </DocumentTitleProvider>
  )
}
