import { useTranslation } from 'react-i18next'
import { HomeLink } from '../system-pages/system-pages.home-link'
import { NoAccessPage } from './no-access'

// The 403 of a place that says nothing of its own: the entry destination, never a path from the URL.
export function GenericNoAccess() {
  const { t } = useTranslation('common')

  return <NoAccessPage body={t('no_access.body')} home={<HomeLink />} />
}
