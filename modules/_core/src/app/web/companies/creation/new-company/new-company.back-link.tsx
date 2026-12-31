import { Link, useLocation } from '@tanstack/react-router'
import { buttonClassName } from '@workampo/ui/actions'
import { useTranslation } from 'react-i18next'

const className = buttonClassName({ variant: 'secondary' })

// Leaves without creating anything: back to Mi cuenta, inside its company or outside any, for whoever came from it, and
// to «Elige una empresa» for the rest.
export function NewCompanyBackLink() {
  const { t } = useTranslation('creation')
  const from = useLocation({ select: ({ state }) => state.fromAccount })

  if (!from)
    return (
      <Link to="/companies" className={className}>
        {t('new_company.back_to_companies')}
      </Link>
    )

  return (
    <Link
      {...(from.slug
        ? { to: '/c/$slug/account', params: { slug: from.slug } }
        : { to: '/account' })}
      className={className}
    >
      {t('new_company.back_to_account')}
    </Link>
  )
}
