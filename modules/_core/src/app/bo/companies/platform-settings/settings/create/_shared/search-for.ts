import {
  LIST_PAGE,
  LIST_SEARCH_MAX_LENGTH,
  type ListQuery,
  type ListSpec,
} from '@workampo/protocol/list-query'

const SUGGESTED = 20

// The first of a list that match what is written. A label left half deleted is searched by its name alone.
export const searchFor = (
  spec: ListSpec,
  { q, filters = {} }: { q: string; filters?: Record<string, string[]> },
): ListQuery => ({
  page: LIST_PAGE.page,
  pageSize: SUGGESTED,
  q: (q.split(' · ')[0] ?? '').trim().slice(0, LIST_SEARCH_MAX_LENGTH),
  sort: spec.defaultSort,
  filters,
})
