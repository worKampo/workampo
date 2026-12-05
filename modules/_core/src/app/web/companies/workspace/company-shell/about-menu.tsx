import { getRouteApi } from '@tanstack/react-router'
import { Text } from '@workampo/ui/content'
import { AboutButton } from '@workampo/ui/layout'
import {
  Menu,
  MenuContent,
  MenuHeader,
  MenuIcon,
  MenuItem,
  MenuLabel,
  MenuLink,
  MenuSeparator,
  MenuTag,
  MenuTrigger,
} from '@workampo/ui/overlays'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

const workspaceRoute = getRouteApi('/c/$slug')
const COPIED_MS = 2000

// Public pages carry the language in the path, English at the root (ADR-0047, ADR-0026).
// shortcut: the path is written here, not read from the public site's config, which does not exist yet; replace it when apps/marketing ships.
const changelogPath = (language: string) =>
  language === 'en' ? '/docs/changelog' : `/${language}/docs/changelog`

// «Sobre worKampo»: what is of the platform, not of the account or the company. Items whose page does not exist
// yet are disabled with a tag; the version, always last, copies on select.
export function AboutMenu() {
  const { t, i18n } = useTranslation('companies')
  const { versionWatch } = workspaceRoute.useRouteContext()
  const { ownVersion, ownBuildDate } = versionWatch
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle')

  useEffect(() => {
    if (state !== 'copied') return
    const timer = setTimeout(() => setState('idle'), COPIED_MS)
    return () => clearTimeout(timer)
  }, [state])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(ownVersion)
      setState('copied')
    } catch {
      // No clipboard (insecure context, old browser) lands here too, as a TypeError.
      setState('failed')
    }
  }

  const soon = (key: 'help' | 'report' | 'privacy' | 'terms') => (
    <MenuItem disabled>
      {t(`shell.about.${key}`)}
      <MenuTag>{t('shell.about.soon')}</MenuTag>
    </MenuItem>
  )

  return (
    <Menu>
      <MenuTrigger asChild>
        <AboutButton label={t('shell.about.trigger')} />
      </MenuTrigger>
      <MenuContent aria-label={t('shell.about.menu')}>
        {soon('help')}
        <MenuLink href={changelogPath(i18n.language)}>{t('shell.about.news')}</MenuLink>
        {soon('report')}
        <MenuSeparator />
        <MenuLabel>{t('shell.about.legal')}</MenuLabel>
        {soon('privacy')}
        {soon('terms')}
        {/* A build with no date (the dev server) has no version worth copying. */}
        {ownBuildDate && (
          <>
            <MenuSeparator />
            <MenuItem
              quiet
              aria-description={t('shell.about.copy')}
              onSelect={(event) => {
                // The menu stays open, to show that it was copied.
                event.preventDefault()
                void copy()
              }}
            >
              {t('shell.about.version', {
                date: new Intl.DateTimeFormat(i18n.language, {
                  dateStyle: 'medium',
                  timeZone: 'UTC',
                }).format(new Date(ownBuildDate)),
                version: ownVersion,
              })}
              <MenuIcon name={state === 'copied' ? 'check' : 'copy'} />
              <span role="status">{state === 'copied' ? t('shell.about.copied') : ''}</span>
            </MenuItem>
          </>
        )}
        {state === 'failed' && (
          <MenuHeader>
            <Text role="alert" size="xs" tone="negative">
              {t('shell.about.copy_failed')}
            </Text>
          </MenuHeader>
        )}
      </MenuContent>
    </Menu>
  )
}
