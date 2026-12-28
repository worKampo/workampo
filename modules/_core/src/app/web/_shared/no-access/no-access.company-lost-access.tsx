import { Link } from '@tanstack/react-router'
import { buttonClassName } from '@workampo/ui/actions'
import { SystemPage } from '@workampo/ui/layout'
import { useTranslation } from 'react-i18next'
import { useDocumentTitle } from '../document-title/document-title'
import { useLegalText } from '../legal-text'

// Nothing in the company opens for the person any more, so the page leaves it and goes to the list of their companies:
// every unit of their access is off (`lost`), or they were removed from it (`removed`).
export function CompanyLostAccess({
  company,
  reason,
}: {
  company: string
  reason: 'lost' | 'removed'
}) {
  // Its texts are not in `common`: the app's first load does not carry them.
  const { t } = useTranslation('team')
  const title = t(`out.${reason}_title`, { company })
  useDocumentTitle(title)
  const legal = useLegalText()

  return (
    <SystemPage
      status="warning"
      title={title}
      body={t(`out.${reason}_body`)}
      actions={
        <Link to="/companies" className={buttonClassName({ variant: 'primary' })}>
          {t('out.link')}
        </Link>
      }
      help={t(`out.${reason}_help`)}
      legal={legal}
    />
  )
}
