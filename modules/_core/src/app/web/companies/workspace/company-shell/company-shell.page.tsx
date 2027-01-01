import { createLink, getRouteApi, Outlet } from '@tanstack/react-router'
import { Avatar } from '@workampo/ui/content'
import { AppShell, HomeLink, NavItem, TopbarCompany, useShellMemory } from '@workampo/ui/layout'
import { Trans, useTranslation } from 'react-i18next'
import { useMe } from '#app/use-cases/access/me.hook'
import { useCompanyContext } from '#app/use-cases/companies/workspace/read-context/read-context.hook'
import { AboutMenu } from '../../../_shared/about-menu'
import { AccountMenu } from '../../../_shared/account-menu/account-menu'
import { useAccountSignOut } from '../../../_shared/account-menu/account-menu.account-sign-out.hook'
import { DocumentTitleProvider } from '../../../_shared/document-title/document-title'
import { useLastCompany } from '../../../_shared/last-company/last-company.hook'
import { CoreMenuIcons } from '../../../_shared/menu/_shared/core-menu-icons'
import { CompanyRecent } from '../../../_shared/menu/company-recent/company-recent'
import { CompanySection } from '../../../_shared/menu/company-section/company-section'
import { CompanyShellSwitcher } from './_shared/company-switcher'

const workspaceRoute = getRouteApi('/c/$slug')
const RouterHomeLink = createLink(HomeLink)
const RouterNavItem = createLink(NavItem)

export function CompanyShell() {
  const { t } = useTranslation('companies')
  const { slug } = workspaceRoute.useParams()
  const { menu } = workspaceRoute.useRouteContext()
  const { data: company } = useCompanyContext(slug)
  const { data: me } = useMe()
  // Per company and person: another person in the same browser gets their own menu.
  const memory = useShellMemory(`app:${slug}:${me?.id ?? ''}`)
  const signOut = useAccountSignOut()
  useLastCompany({ userId: me?.id, altKey: company?.altKey })

  // The loader cached the context before the shell renders.
  if (!company) return null

  const avatar = <Avatar kind="company" name={company.name} />
  // A member whose accesses all lie below the company has no role in it: the company shows its name alone.
  const role = company.role ? t(`shell.roles.${company.role}`) : undefined

  return (
    <DocumentTitleProvider company={company.name}>
      <AppShell
        labels={{
          skipToContent: t('shell.skip_to_content'),
          navigation: t('shell.main_nav'),
          openNav: t('shell.open_nav'),
          closeNav: t('shell.close_nav'),
          navDialog: t('shell.nav_dialog'),
          unpin: t('shell.unpin'),
          shortcut: t('shell.shortcut'),
          expand: t('shell.expand'),
          pin: t('shell.pin'),
        }}
        collapsed={memory.collapsed}
        onCollapsedChange={memory.setCollapsed}
        company={
          <CompanyShellSwitcher
            slug={slug}
            name={company.name}
            tooltip={
              role ? (
                <Trans
                  t={t}
                  i18nKey="shell.company_tooltip"
                  values={{ company: company.name, role }}
                  components={{ name: <bdi /> }}
                />
              ) : (
                <bdi>{company.name}</bdi>
              )
            }
          />
        }
        home={
          <RouterHomeLink
            to="/c/$slug"
            params={{ slug }}
            icon={CoreMenuIcons.home}
            label={t('shell.home')}
            activeOptions={{ exact: true }}
            activeProps={{ current: true }}
          />
        }
        tools={<AboutMenu />}
        nav={
          <>
            <CompanySection
              slug={slug}
              viewer={company}
              open={memory.open.company}
              onOpenChange={(open) => memory.setOpen('company', open)}
            />
            {menu.map(({ module, Items }) => (
              <Items key={module} slug={slug} NavLink={RouterNavItem} />
            ))}
          </>
        }
        recent={
          <CompanyRecent
            slug={slug}
            viewer={company}
            scope={`app:${slug}:${me?.id ?? ''}`}
            open={memory.open.recent}
            onOpenChange={(open) => memory.setOpen('recent', open)}
          />
        }
        user={
          <AccountMenu
            slug={slug}
            signOut={signOut}
            {...(role && { roleIn: t('shell.account.role_in', { role, company: company.name }) })}
          />
        }
        topbar={<TopbarCompany avatar={avatar} name={company.name} />}
      >
        <Outlet />
      </AppShell>
    </DocumentTitleProvider>
  )
}
