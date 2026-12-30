import { useQueryClient } from '@tanstack/react-query'
import { useNavigate, useRouter } from '@tanstack/react-router'
import { LANGUAGE_NAMES, LANGUAGES, type Language } from '@workampo/i18n'
import { Avatar } from '@workampo/ui/content'
import { AccountBarButton, AccountBarSlot, UserButton } from '@workampo/ui/layout'
import {
  Menu,
  MenuContent,
  MenuHeader,
  MenuIcon,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTag,
  MenuTrigger,
} from '@workampo/ui/overlays'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useApiClient } from '#app/use-cases/_shared/api-client-context'
import { errorKeyOf } from '#app/use-cases/_shared/error-key/error-key'
import { meQueryOptions, useMe } from '#app/use-cases/access/me.hook'
import type { useSignOut } from '#app/use-cases/access/session/sign-out/sign-out.hook'
import { useUpdateMe } from '#app/use-cases/access/session/update-me/update-me.hook'
import { loadLanguage } from '../i18n/i18n'
import { forgetPageLanguage } from '../i18n/i18n.page-language'
import { type Theme, useTheme } from '../theme/theme.hook'
import { useToast } from '../toast/toast'

const THEMES = ['light', 'dark', 'system'] as const
const THEME_ICONS = { light: 'sun', dark: 'moon', system: 'monitor' } as const

// In the shell (sidebar or side menu, which owns the sign-out) it is the sidebar button with «Mi cuenta».
// `bar` is the card screens' account button at the end of the top bar: its menu opens downwards, with no «Mi cuenta» (no company there).
export function AccountMenu({
  signOut,
  bar = false,
  myAccount = !bar,
  roleIn,
}: {
  signOut: ReturnType<typeof useSignOut>
  bar?: boolean
  myAccount?: boolean
  roleIn?: string
}) {
  const { t, i18n } = useTranslation(['companies', 'access', 'api', 'common'])
  const navigate = useNavigate()
  const toast = useToast()
  const { data: me } = useMe()
  const language = useLanguageChoice()

  if (!me) return bar ? <AccountBarSlot /> : null

  const name = me.name ?? me.email
  const avatar = <Avatar kind="person" name={name} />

  return (
    <Menu>
      <MenuTrigger asChild>
        {bar ? (
          <AccountBarButton
            avatar={avatar}
            name={me.name ?? undefined}
            email={me.email}
            aria-busy={signOut.isPending || undefined}
          />
        ) : (
          <UserButton
            avatar={avatar}
            name={me.name ?? undefined}
            email={me.email}
            aria-busy={signOut.isPending || undefined}
          />
        )}
      </MenuTrigger>
      <MenuContent
        {...(bar && { className: 'w-68' })}
        aria-label={t('companies:shell.account_menu')}
      >
        <MenuHeader avatar={avatar} secondary={me.name && me.email} tertiary={roleIn}>
          {name}
        </MenuHeader>
        <MenuSeparator />
        {myAccount && (
          <>
            <MenuItem disabled>
              <MenuIcon name="person" />
              {t('companies:shell.account.my_account')}
              <MenuTag>{t('companies:shell.about.soon')}</MenuTag>
            </MenuItem>
            <MenuSeparator />
          </>
        )}
        <MenuRadioGroup
          row
          icon={<MenuIcon name="globe" />}
          label={t('common:language.label')}
          value={i18n.language}
        >
          {LANGUAGES.map((option) => (
            <MenuRadioItem
              key={option}
              value={option}
              lang={option}
              aria-label={LANGUAGE_NAMES[option]}
              tooltip={LANGUAGE_NAMES[option]}
              busy={language.pending === option}
              onSelect={() => language.choose(option)}
            >
              {option.toUpperCase()}
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
        <ThemeRow />
        <MenuSeparator />
        <MenuItem
          busy={signOut.isPending}
          onSelect={(event) => {
            // The menu stays open while signing out, to show the busy state; a failure goes to the toast.
            event.preventDefault()
            signOut.mutate(undefined, {
              onSuccess: () => {
                void navigate({ to: '/login' })
              },
              onError: (error) => toast({ tone: 'error', text: t(errorKeyOf(error)) }),
            })
          }}
        >
          <MenuIcon name="logout" />
          {t('common:sign_out')}
        </MenuItem>
      </MenuContent>
    </Menu>
  )
}

// Its own component so the theme hook runs only while the menu is open; the page script keeps the theme otherwise.
function ThemeRow() {
  const { t } = useTranslation('companies')
  const { theme, setTheme } = useTheme()

  return (
    <MenuRadioGroup
      row
      icon={<MenuIcon name={THEME_ICONS[theme]} />}
      label={t('shell.account.theme.label')}
      value={theme}
      onValueChange={(next) => setTheme(next as Theme)}
    >
      {THEMES.map((option) => (
        <MenuRadioItem
          key={option}
          value={option}
          aria-label={t(`shell.account.theme.${option}`)}
          tooltip={t(`shell.account.theme.${option}`)}
        >
          <MenuIcon name={THEME_ICONS[option]} />
        </MenuRadioItem>
      ))}
    </MenuRadioGroup>
  )
}

// With a session the choice goes only to the account, never to the cookie. All or nothing: the
// texts load and the account saves before the app switches; a failure goes back to the previous option.
function useLanguageChoice() {
  const { t, i18n } = useTranslation('common')
  const { data: me } = useMe()
  const updateMe = useUpdateMe()
  const queryClient = useQueryClient()
  const router = useRouter()
  const toast = useToast()
  const meKey = meQueryOptions(useApiClient()).queryKey
  const [pending, setPending] = useState<Language>()

  // The toast's «Reintentar» keeps an old `choose` whose `pending` is stale: the lock must be a ref.
  const saving = useRef(false)

  const choose = async (language: Language) => {
    // Against the account, not the screen: a language shown by the company's default is saved too.
    if (language === me?.language || saving.current) return
    saving.current = true
    setPending(language)
    try {
      await loadLanguage(language)
      await updateMe.mutateAsync({ language })
      // The account says its own from now on: signing out goes to the sign-in with no guard in between.
      forgetPageLanguage(router.options.context.browser.storage)
      // A sign-out or another account while saving: the page is no longer that account's.
      if (queryClient.getQueryData(meKey)?.id === me?.id) await i18n.changeLanguage(language)
    } catch {
      toast({
        tone: 'error',
        text: t('language.failed'),
        action: { label: t('language.retry'), onAction: () => void choose(language) },
      })
    }
    saving.current = false
    setPending(undefined)
  }

  return { pending, choose }
}
