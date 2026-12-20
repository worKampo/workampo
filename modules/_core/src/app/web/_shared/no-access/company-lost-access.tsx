import { Link } from '@tanstack/react-router'
import { buttonClassName } from '@workampo/ui/actions'
import { SystemPage } from '@workampo/ui/layout'
import { useTranslation } from 'react-i18next'
import { useDocumentTitle } from '../document-title/document-title'
import { useLegalText } from '../legal-footer/legal-text'

// The person is still in the company but every unit of their access is off: nothing in it opens, so the page
// leaves the company and goes to the list of their companies. `company` is the name the API sent in the 403.
export function CompanyLostAccess({ company }: { company: string }) {
  const { t } = useTranslation('common')
  const title = t('no_access.lost_title', { company })
  useDocumentTitle(title)
  const legal = useLegalText()

  return (
    <SystemPage
      status="warning"
      title={title}
      body={t('no_access.lost_body')}
      actions={
        <Link to="/companies" className={buttonClassName({ variant: 'primary' })}>
          {t('no_access.lost_link')}
        </Link>
      }
      help={t('no_access.lost_help')}
      legal={legal}
    />
  )
}
