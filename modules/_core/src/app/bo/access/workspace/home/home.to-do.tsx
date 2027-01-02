import { CardList } from '@workampo/ui/content'
import type { Ref } from 'react'
import { useTranslation } from 'react-i18next'
import type { PendingRequests } from '#app/use-cases/companies/backoffice/platform-settings/pending-requests/pending-requests.hook'
import { CoreMenuIcons } from '../../../../web/_shared/menu/_shared/core-menu-icons'
import { RouterListRowLink } from '../../../../web/_shared/router/_shared/router-list-row-link'

type Asking = PendingRequests['companies']

// What each limit counts.
const COUNTED: Record<string, 'people' | 'places' | 'companies' | undefined> = {
  'core.max-people': 'people',
  'core.max-places': 'places',
  'core.max-owned': 'companies',
}

// What is left to do, each line leading to its list with only those. Only who asks for a higher limit, for now.
export function HomeToDo({
  pending,
  ref,
}: {
  pending: PendingRequests
  ref: Ref<HTMLUListElement>
}) {
  const { t, i18n } = useTranslation('backoffice')
  const { companies, people } = pending

  // The one who asked and how much; of several, the one who has waited longest and how many more.
  function detail({ count, first }: Asking) {
    if (!first) return undefined
    const { name, key, asked, had } = first
    if (count > 1) return t('asking.and_more', { name, count: count - 1 })
    const counted = COUNTED[key]
    if (!counted) return name
    const number = new Intl.NumberFormat(i18n.language)

    return t(`asking.wants.${counted}`, {
      name,
      asked: number.format(asked),
      had: number.format(had),
    })
  }

  return (
    <CardList ref={ref} aria-label={t('home.to_do')}>
      {companies.count > 0 && (
        <li>
          <RouterListRowLink
            to="/companies"
            search={{ view: 'asking' }}
            leading={CoreMenuIcons.company}
            title={t('asking.companies_ask', { count: companies.count })}
            subtitle={detail(companies)}
          />
        </li>
      )}
      {people.count > 0 && (
        <li>
          <RouterListRowLink
            // The app, whose addresses are the typed ones, has no such page.
            to={'/users' as string}
            search={{ view: 'asking' }}
            leading={CoreMenuIcons.person}
            title={t('asking.people_ask', { count: people.count })}
            subtitle={detail(people)}
          />
        </li>
      )}
    </CardList>
  )
}
