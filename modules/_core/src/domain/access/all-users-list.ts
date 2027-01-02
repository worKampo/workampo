import { defineList } from '@workampo/protocol/list-query'

// Who has chosen no language, or is in no company.
export const NONE = 'none'

export const USER_LANGUAGES = ['es', 'en', 'ca', NONE] as const

// In some company, or in none.
export const USER_COMPANIES = ['some', NONE] as const

// Backoffice › Usuarios: every account. A company is any id: one that does not exist finds nobody.
export const allUsersList = defineList({
  sortable: ['name', 'company'],
  defaultSort: 'name',
  search: true,
  filters: {
    company: {},
    companies: { options: USER_COMPANIES },
    language: { options: USER_LANGUAGES },
    // A request for a higher limit waits for an answer.
    asks: { options: ['more'] },
  },
})
