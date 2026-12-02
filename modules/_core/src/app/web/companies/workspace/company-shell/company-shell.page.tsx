import { useQueryClient } from '@tanstack/react-query'
import { createLink, getRouteApi, Outlet, useNavigate } from '@tanstack/react-router'
import { LANGUAGE_NAMES, LANGUAGES, type Language } from '@workampo/i18n'
import { Avatar, Text } from '@workampo/ui/content'
import { AppShell, CompanyLink, NavItem, TopbarCompany, UserButton } from '@workampo/ui/layout'
import {
  Menu,
  MenuContent,
  MenuHeader,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from '@workampo/ui/overlays'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useApiClient } from '#app/use-cases/_shared/api-client-context'
import { errorKeyOf } from '#app/use-cases/_shared/error-key'
import { meQueryOptions, useMe } from '#app/use-cases/access/me.hook'
import { useSignOut } from '#app/use-cases/access/session/sign-out/sign-out.hook'
import { useUpdateMe } from '#app/use-cases/access/session/update-me/update-me.hook'
import { useCompanyContext } from '#app/use-cases/companies/workspace/read-context/read-context.hook'
import { DocumentTitleProvider } from '../../../_shared/document-title/document-title'
import { loadLanguage } from '../../../_shared/i18n/i18n'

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
        nav={
          <RouterNavItem
            to="/c/$slug"
            params={{ slug }}
            icon={<HomeIcon />}
            label={t('shell.home')}
            activeOptions={{ exact: true }}
            activeProps={{ current: true }}
          />
        }
        user={<AccountMenu signOut={signOut} />}
        topbar={<TopbarCompany avatar={avatar} name={company.name} />}
      >
        <Outlet />
      </AppShell>
    </DocumentTitleProvider>
  )
}

// AppShell renders it in the sidebar or the side menu; the shell owns the sign-out so its state survives the switch.
function AccountMenu({ signOut }: { signOut: ReturnType<typeof useSignOut> }) {
  const { t, i18n } = useTranslation(['companies', 'access', 'api', 'common'])
  const navigate = useNavigate()
  const { data: me } = useMe()
  const language = useLanguageChoice()

  if (!me) return null

  const error = signOut.error ?? language.error

  return (
    <Menu>
      <MenuTrigger asChild>
        <UserButton
          avatar={<Avatar kind="person" name={me.name ?? me.email} />}
          name={me.name ?? undefined}
          email={me.email}
          aria-busy={signOut.isPending || !!language.pending || undefined}
        />
      </MenuTrigger>
      <MenuContent aria-label={t('companies:shell.account_menu')}>
        <MenuHeader>
          <span dir="auto">{me.name ?? me.email}</span>
          {me.name && (
            <Text dir="auto" size="xs" tone="muted">
              {me.email}
            </Text>
          )}
        </MenuHeader>
        <MenuSeparator />
        <MenuRadioGroup label={t('common:language.label')} value={i18n.language}>
          {LANGUAGES.map((option) => (
            <MenuRadioItem
              key={option}
              value={option}
              lang={option}
              busy={language.pending === option}
              onSelect={(event) => {
                // The menu stays open, to show the busy option and then the new language.
                event.preventDefault()
                language.choose(option)
              }}
            >
              {LANGUAGE_NAMES[option]}
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
        <MenuSeparator />
        <MenuItem
          busy={signOut.isPending}
          onSelect={(event) => {
            // The menu stays open while signing out, to show the busy state or the error.
            event.preventDefault()
            signOut.mutate(undefined, { onSuccess: () => navigate({ to: '/login' }) })
          }}
        >
          {t('common:sign_out')}
        </MenuItem>
        {error ? (
          <MenuHeader>
            <Text role="alert" tone="negative">
              {t(errorKeyOf(error))}
            </Text>
          </MenuHeader>
        ) : null}
      </MenuContent>
    </Menu>
  )
}

// With a session the choice goes only to the account, never to the cookie. All or nothing: the
// texts load and the account saves before the app switches.
function useLanguageChoice() {
  const { i18n } = useTranslation()
  const { data: me } = useMe()
  const updateMe = useUpdateMe()
  const queryClient = useQueryClient()
  const meKey = meQueryOptions(useApiClient()).queryKey
  const [pending, setPending] = useState<Language>()
  const [error, setError] = useState<unknown>()

  const choose = async (language: Language) => {
    // Against the account, not the screen: a language shown by the company's default is saved too.
    if (language === me?.language || pending) return
    setPending(language)
    setError(undefined)
    try {
      await loadLanguage(language)
      await updateMe.mutateAsync({ language })
      // A sign-out or another account while saving: the page is no longer that account's.
      if (queryClient.getQueryData(meKey)?.id === me?.id) await i18n.changeLanguage(language)
    } catch (failure) {
      setError(failure)
    }
    setPending(undefined)
  }

  return { pending, error, choose }
}

function HomeIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      width={16}
      height={16}
    >
      <path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
    </svg>
  )
}
