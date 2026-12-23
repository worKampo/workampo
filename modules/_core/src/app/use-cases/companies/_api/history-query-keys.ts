import type { HistoryRequest } from './history.api'

// The key of a company's history, apart from the others so the page, which loads on its own, shares no module with the
// shell for it.
export const historyQueryKeys = (slug: string) => ['companies', 'history', slug] as const
export const historyQueryKey = (slug: string, request: HistoryRequest) =>
  [...historyQueryKeys(slug), request] as const
