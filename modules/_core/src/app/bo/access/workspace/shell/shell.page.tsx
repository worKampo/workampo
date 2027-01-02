import { createLink, Navigate, Outlet } from '@tanstack/react-router'
import {
  AppShell,
  BackofficeHeader,
  HomeLink,
  TopbarBackoffice,
  useShellMemory,
} from '@workampo/ui/layout'
import { useTranslation } from 'react-i18next'
import { useMe } from '#app/use-cases/access/me.hook'
import { useStaffRole } from '#app/use-cases/access/staff-role.hook'
import { AboutMenu } from '../../../../web/_shared/about-menu'
import { AccountMenu } from '../../../../web/_shared/account-menu/account-menu'
import { useAccountSignOut } from '../../../../web/_shared/account-menu/account-menu.account-sign-out.hook'
import { DocumentTitleProvider } from '../../../../web/_shared/document-title/document-title'
import { CoreMenuIcons } from '../../../../web/_shared/menu/_shared/core-menu-icons'
import { Recent } from '../../../../web/_shared/menu/recent/recent'
import { ShellSection } from './shell.section'
import { useShellSections } from './shell.sections.hook'

const RouterHomeLink = createLink(HomeLink)

// The app's own menu, with the backoffice where a company would be. It holds only what exists.
export function BackofficeShell() {
  const { t } = useTranslation(['companies', 'backoffice'])
  const { data: me } = useMe()
  const staffRole = useStaffRole()
  const scope = `bo:${me?.id ?? ''}`
  const memory = useShellMemory(scope)
  const signOut = useAccountSignOut()
  const sections = useShellSections()
  const name = t('backoffice:shell.name')
  const role = staffRole && t(`backoffice:roles.${staffRole}`)
  // Out of the team, or signed out in another tab: here no other request would notice it (@id:access-335-5).
  if (me === null) return <Navigate to="/login" />

  return (
    <DocumentTitleProvider company={name}>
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
        company={<BackofficeHeader label={name} role={role} />}
        home={
          <RouterHomeLink
            to="/home"
            icon={CoreMenuIcons.home}
            label={t('shell.home')}
            activeProps={{ current: true }}
          />
        }
        tools={<AboutMenu />}
        nav={sections.map((section) => (
          <ShellSection
            key={section.id}
            {...section}
            open={memory.open[section.id]}
            onOpenChange={(open) => memory.setOpen(section.id, open)}
          />
        ))}
        recent={
          <Recent
            pages={sections.flatMap(({ pages }) => pages)}
            scope={scope}
            open={memory.open.recent}
            onOpenChange={(open) => memory.setOpen('recent', open)}
          />
        }
        user={<AccountMenu signOut={signOut} {...(role && { roleIn: role })} />}
        topbar={<TopbarBackoffice label={name} />}
      >
        <Outlet />
      </AppShell>
    </DocumentTitleProvider>
  )
}
