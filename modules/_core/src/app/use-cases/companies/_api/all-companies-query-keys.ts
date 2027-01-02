import type { ListQuery } from '@workampo/protocol/list-query'

// The companies as worKampo's team sees them, in the backoffice.
export const allCompaniesQueryKey = (query: ListQuery) =>
  ['companies', 'backoffice', 'list', query] as const

export const companyRecordQueryKey = (id: string) =>
  ['companies', 'backoffice', 'record', id] as const
