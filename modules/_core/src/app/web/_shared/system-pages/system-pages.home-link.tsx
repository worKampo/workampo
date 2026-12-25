import { Link } from '@tanstack/react-router'
import { buttonClassName } from '@workampo/ui/actions'
import { useTranslation } from 'react-i18next'

// A fixed destination: never built from returnTo or anything else in the URL.
export function HomeLink() {
  const { t } = useTranslation('common')
  return (
    <Link to="/home" className={buttonClassName({ variant: 'secondary' })}>
      {t('system_pages.home')}
    </Link>
  )
}
