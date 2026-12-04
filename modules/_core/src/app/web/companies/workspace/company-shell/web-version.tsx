import { getRouteApi } from '@tanstack/react-router'
import { Text } from '@workampo/ui/content'
import { MenuHeader, MenuItem, MenuSeparator } from '@workampo/ui/overlays'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

const workspaceRoute = getRouteApi('/c/$slug')
const COPIED_MS = 2000

// Public pages carry the language in the path, English at the root (ADR-0047, ADR-0026).
// shortcut: the path is written here, not read from the public site's config, which does not exist yet; replace it when apps/marketing ships.
const changelogPath = (language: string) =>
  language === 'en' ? '/docs/changelog' : `/${language}/docs/changelog`

// The last lines of the account menu: which web the browser has loaded, copied with one click, and the news.
export function WebVersion() {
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

  return (
    <>
      <MenuSeparator />
      {/* A build with no date (the dev server) has no version worth copying. */}
      {ownBuildDate && (
        <MenuItem
          aria-description={t('shell.version.copy')}
          quiet
          onSelect={(event) => {
            // The menu stays open, to show that it was copied.
            event.preventDefault()
            void copy()
          }}
        >
          <span>
            {t('shell.version.line', {
              date: new Intl.DateTimeFormat(i18n.language, {
                dateStyle: 'medium',
                timeZone: 'UTC',
              }).format(new Date(ownBuildDate)),
              version: ownVersion,
            })}
          </span>
          <span role="status">{state === 'copied' ? t('shell.version.copied') : ''}</span>
        </MenuItem>
      )}
      {state === 'failed' && (
        <MenuHeader>
          <Text role="alert" size="xs" tone="negative">
            {t('shell.version.copy_failed')}
          </Text>
        </MenuHeader>
      )}
      <MenuItem asChild quiet>
        <a href={changelogPath(i18n.language)} target="_blank" rel="noopener noreferrer">
          {t('shell.version.whats_new')}
        </a>
      </MenuItem>
    </>
  )
}
