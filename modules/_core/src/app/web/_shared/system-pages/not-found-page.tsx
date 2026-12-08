import { SystemPage } from '@workampo/ui/layout'
import { useTranslation } from 'react-i18next'
import { useDocumentTitle } from '../document-title/document-title'
import { useLegalText } from '../legal-footer/legal-text'
import { HomeLink } from './home-link'

// Nothing from the path or the query is rendered, so a foreign and a missing company look the same.
export function NotFoundPage() {
  const { t } = useTranslation('common')
  useDocumentTitle(t('system_pages.not_found.title'))
  const legal = useLegalText()

  return (
    <SystemPage
      status="info"
      title={t('system_pages.not_found.title')}
      body={t('system_pages.not_found.body')}
      code={t('system_pages.not_found.code')}
      actions={<HomeLink />}
      legal={legal}
    />
  )
}
