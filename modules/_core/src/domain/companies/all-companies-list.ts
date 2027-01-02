import { defineList } from '@workampo/protocol/list-query'

// A company on trial is an active one for worKampo's team: nobody pays yet.
export const COMPANY_STATES = ['active', 'deleting'] as const

export type CompanyState = (typeof COMPANY_STATES)[number]

// Only its owner, or someone else too.
export const COMPANY_SIZES = ['alone', 'team'] as const

// What counts as a new company: the figure of the view and the filter say the same.
export const NEW_COMPANY_DAYS = 7

// Backoffice › Empresas: every company, newest first.
export const allCompaniesList = defineList({
  sortable: ['name', 'owner', 'state', 'people', 'created'],
  defaultSort: '-created',
  search: true,
  filters: {
    state: { options: COMPANY_STATES },
    created: { options: ['week'] },
    people: { options: COMPANY_SIZES },
    // A request for a higher limit waits for an answer.
    asks: { options: ['more'] },
  },
})
