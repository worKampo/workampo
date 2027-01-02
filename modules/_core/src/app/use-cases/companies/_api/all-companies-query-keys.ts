import type { ListQuery } from '@workampo/protocol/list-query'

// The companies as worKampo's team sees them, in the backoffice.
export const allCompaniesListsQueryKey = ['companies', 'backoffice', 'list'] as const

export const allCompaniesQueryKey = (query: ListQuery) =>
  [...allCompaniesListsQueryKey, query] as const

export const companyRecordQueryKey = (id: string) =>
  ['companies', 'backoffice', 'record', id] as const
