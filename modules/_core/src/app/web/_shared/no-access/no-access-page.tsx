import { ErrorBlock } from '@workampo/ui/layout'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useDocumentTitle } from '../document-title/document-title'

// A section that exists but the person's role does not use: it takes the content area and the menu stays.
// `body` and `home` are the place's own (a company, the backoffice); nothing from the URL is shown.
export function NoAccessPage({ body, home }: { body: ReactNode; home: ReactNode }) {
  const { t } = useTranslation('common')
  useDocumentTitle(t('no_access.title'))

  return (
    <ErrorBlock
      status="warning"
      title={t('no_access.title')}
      body={body}
      code={t('no_access.code')}
      actions={home}
      focusTitle
      framed
    />
  )
}
