import { useMatches } from '@tanstack/react-router'
import { type TitleTools, TitleToolsProvider } from '@workampo/ui/layout'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useCopy } from '../../copy/copy.hook'
import { helpHref, helpKeyOf } from '../help-key/help-key'
import { HELP_PUBLISHED } from './help-switch'

// Gives Page and CardScreen their copy-link and help tools from the route's meta (staticData).
export function RouteTitleTools({ children }: { children: ReactNode }) {
  const { t, i18n } = useTranslation('common')
  const { copyLink } = useCopy()
  const matches = useMatches()
  const last = matches.at(-1)
  // A not-found or error page (SystemPage) draws no tools.
  const failed = matches.some((match) => match.error || match._notFound)
  const published = last?.context.helpPublished ?? HELP_PUBLISHED
  const target =
    published && last && !failed ? helpKeyOf(last, last.search as Record<string, unknown>) : null
  const tools: TitleTools = {
    ...(target && {
      help: {
        href: helpHref({ ...target, language: i18n.language }),
        label: t('title_tools.help_new_tab'),
        tooltip: t('title_tools.help'),
      },
    }),
    ...(!failed &&
      last?.staticData.link !== false && {
        copy: { label: t('title_tools.copy_link'), onCopy: () => void copyLink() },
      }),
  }

  return <TitleToolsProvider value={tools}>{children}</TitleToolsProvider>
}
