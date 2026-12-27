import type { HistoryRequest } from './history.api'

// The key of a company's history, apart from the others so the page, which loads on its own, shares no module with the
// shell for it.
export const historyQueryKeys = (slug: string) => ['companies', 'history', slug] as const
export const historyQueryKey = (slug: string, request: HistoryRequest) =>
  [...historyQueryKeys(slug), request] as const
// Apart from the lists', which go when another order is asked.
export const historyEntryQueryPrefix = (slug: string) =>
  ['companies', 'history-entry', slug] as const
export const historyEntryQueryKey = (slug: string, id: string) =>
  [...historyEntryQueryPrefix(slug), id] as const
export const personQueryKeys = (slug: string) => ['companies', 'person', slug] as const
export const personQueryKey = (slug: string, userId: string) =>
  [...personQueryKeys(slug), userId] as const
export const historyPeopleQueryKey = (slug: string) =>
  ['companies', 'history-people', slug] as const
export const latestChangesQueryPrefix = (slug: string) =>
  ['companies', 'history-latest', slug] as const
export const latestChangesQueryKey = (slug: string, filters: HistoryRequest['filters']) =>
  [...latestChangesQueryPrefix(slug), filters] as const
