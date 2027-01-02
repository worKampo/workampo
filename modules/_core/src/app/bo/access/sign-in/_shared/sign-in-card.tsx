import { CardScreen } from '@workampo/ui/layout'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useDocumentTitle } from '../../../../web/_shared/document-title/document-title'
import { LanguageSelect, useLanguageSelect } from '../../../../web/_shared/language-select'
import { useLegalText } from '../../../../web/_shared/legal-text'

// The card of every screen before the session. `tab` is the screen's own name in the browser's tab; the first one has
// none: it is the backoffice itself.
export function SignInCard({
  title,
  tab,
  children,
}: {
  title: string
  tab?: string
  children: ReactNode
}) {
  const { t } = useTranslation('backoffice')
  const language = useLanguageSelect()
  const legal = useLegalText(true)
  useDocumentTitle([tab, t('shell.name')].filter(Boolean).join(' · '))

  return (
    <CardScreen title={title} dot actions={<LanguageSelect {...language} />} legal={legal}>
      {children}
    </CardScreen>
  )
}
