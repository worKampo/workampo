import type { ListQuery } from '@workampo/protocol/list-query'
// Every TanStack Query key of the companies domain: hooks import them from here, never from each other.
export const companyContextQueryPrefix = ['companies', 'context'] as const
export const companyContextQueryKey = (slug: string) =>
  [...companyContextQueryPrefix, slug] as const
export const slugAvailabilityQueryKey = (slug: string) =>
  ['companies', 'slug-availability', slug] as const
export const companyAddressQueryKey = ['companies', 'address'] as const
export const myCompaniesQueryPrefix = ['companies', 'mine'] as const
export const myCompaniesQueryKey = (query: ListQuery) => [...myCompaniesQueryPrefix, query] as const
export const openLinkQueryKey = (token: string) => ['companies', 'invitation-link', token] as const
