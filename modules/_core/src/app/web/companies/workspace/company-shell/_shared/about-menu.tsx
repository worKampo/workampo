import { getRouteApi } from '@tanstack/react-router'
import { AboutButton } from '@workampo/ui/layout'
import {
  Menu,
  MenuContent,
  MenuIcon,
  MenuItem,
  MenuLabel,
  MenuLink,
  MenuProduct,
  MenuSeparator,
  MenuTag,
  MenuText,
  MenuTrigger,
} from '@workampo/ui/overlays'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { helpHref } from '../../../../_shared/help/help-key/help-key'
import { useToast } from '../../../../_shared/toast/toast'

const workspaceRoute = getRouteApi('/c/$slug')

// Enough to tell a version on screen; what is copied is the whole of it.
const SHORT_VERSION = 7

// «Sobre worKampo»: what is of the platform, not of the account or the company. Items whose page does not exist
// yet are disabled with a tag; the product with its version, always last,
// copies the whole version on select and says so in a toast.
export function AboutMenu() {
  const { t, i18n } = useTranslation('companies')
  const { versionWatch, newsPublished, legalPublished } = workspaceRoute.useRouteContext()
  const { ownVersion, ownBuildDate } = versionWatch
  const toast = useToast()
  const [open, setOpen] = useState(false)
  // After a failed copy the menu stays open with the version as text to select by hand.
  const [copyFailed, setCopyFailed] = useState(false)

  // The result is a toast of the app, outside the menu; it closes on success and stays open on failure.
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(ownVersion)
      setOpen(false)
      toast({ tone: 'success', text: t('shell.about.copied') })
    } catch {
      setCopyFailed(true)
      // No clipboard (insecure context, old browser) lands here too, as a TypeError.
      toast({ tone: 'error', text: t('shell.about.copy_failed') })
    }
  }

  const soon = (
    key: 'news' | 'report' | 'privacy' | 'terms',
    icon: 'megaphone' | 'flag' | 'lock' | 'document',
  ) => (
    <MenuItem disabled>
      <MenuIcon name={icon} />
      {t(`shell.about.${key}`)}
      <MenuTag>{t('shell.about.soon')}</MenuTag>
    </MenuItem>
  )

  const legal = (key: 'privacy' | 'terms', icon: 'lock' | 'document') =>
    legalPublished.includes(key) ? (
      <MenuLink icon={icon} href={`/legal/${key}`}>
        {t(`shell.about.${key}`)}
      </MenuLink>
    ) : (
      soon(key, icon)
    )

  return (
    <Menu
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) setCopyFailed(false)
      }}
    >
      <MenuTrigger asChild>
        <AboutButton label={t('shell.about.trigger')} />
      </MenuTrigger>
      <MenuContent aria-label={t('shell.about.menu')}>
        <MenuLink icon="help" href={helpHref({ language: i18n.language })}>
          {t('shell.about.help')}
        </MenuLink>
        {newsPublished ? (
          <MenuLink icon="megaphone" href={helpHref({ key: 'changelog', language: i18n.language })}>
            {t('shell.about.news')}
          </MenuLink>
        ) : (
          soon('news', 'megaphone')
        )}
        {soon('report', 'flag')}
        <MenuSeparator />
        <MenuLabel>{t('shell.about.legal')}</MenuLabel>
        {legal('privacy', 'lock')}
        {legal('terms', 'document')}
        {/* A build with no date (the dev server) has no version worth copying. */}
        {ownBuildDate && (
          <>
            <MenuSeparator />
            <MenuItem
              quiet
              aria-description={t('shell.about.copy')}
              onSelect={(event) => {
                event.preventDefault()
                void copy()
              }}
            >
              <MenuProduct>
                {new Intl.DateTimeFormat(i18n.language, {
                  dateStyle: 'medium',
                  timeZone: 'UTC',
                }).format(new Date(ownBuildDate))}
                {` · ${ownVersion.slice(0, SHORT_VERSION)}`}
              </MenuProduct>
              <MenuIcon name="copy" />
            </MenuItem>
            {copyFailed && <MenuText>{ownVersion}</MenuText>}
          </>
        )}
      </MenuContent>
    </Menu>
  )
}
