import { Avatar } from '@workampo/ui/content'
import type { ListFilterGroup } from '@workampo/ui/data'
import type { TFunction } from 'i18next'
import type {
  UserRow,
  UsersPage,
} from '#app/use-cases/access/backoffice/list-all-users/list-all-users.hook'
import { NONE, USER_COMPANIES, USER_LANGUAGES } from '#domain/access/all-users-list'
import { languageName } from '../../../../../_shared/language-name'
import { AsksMoreBadge } from '../../../../../_shared/limits/asks-more-badge'

// A company, having some or none, the language and asking for a higher limit. The companies come with the list: one that an address brings and
// nobody is in is kept, to be removed.
export const usersFilters = (
  t: TFunction<'backoffice'>,
  companies: UsersPage['companies'],
): ListFilterGroup<UserRow>[] => [
  {
    id: 'company',
    label: t('users.filters.company'),
    all: t('users.filters.any_company'),
    search: t('users.filters.search_company'),
    options: companies.map(({ id, name }) => ({
      value: id,
      label: name,
      avatar: <Avatar kind="company" name={name} size="sm" />,
    })),
    nameOf: () => t('users.filters.other_company'),
  },
  {
    id: 'companies',
    label: t('users.list.companies'),
    all: t('users.filters.any_company'),
    options: USER_COMPANIES.map((value) => ({ value, label: t(`users.filters.${value}`) })),
  },
  {
    id: 'language',
    label: t('users.record.language'),
    options: USER_LANGUAGES.map((language) => ({
      value: language,
      label: language === NONE ? t('users.record.no_language') : languageName(language),
    })),
  },
  {
    id: 'asks',
    label: t('asking.filter'),
    options: [{ value: 'more', label: t('asking.badge'), badge: <AsksMoreBadge /> }],
  },
]
