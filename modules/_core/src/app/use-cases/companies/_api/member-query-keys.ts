import type { ListQuery } from '@workampo/protocol/list-query'

// The lists of the people of a company, apart from the others so the shell does not load them.
export const membersQueryKeys = (slug: string) => ['companies', 'members', slug] as const
export const membersQueryKey = (slug: string, query: ListQuery) =>
  [...membersQueryKeys(slug), query] as const
