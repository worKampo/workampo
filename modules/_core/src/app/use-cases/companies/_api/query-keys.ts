import type { ListQuery } from '@workampo/protocol/list-query'
// Every TanStack Query key of the companies domain: hooks import them from here, never from each other.
export const companyContextQueryPrefix = ['companies', 'context'] as const
export const companyContextQueryKey = (slug: string) =>
  [...companyContextQueryPrefix, slug] as const
// The 404, with the company's name, of who was removed while they had it open: what its page says.
export const companyLeftQueryKey = (slug: string) => ['companies', 'left', slug] as const
// Kept while the person is leaving the company they have open: its 404 is their own doing, not a removal.
export const companyLeavingQueryKey = (slug: string) => ['companies', 'leaving', slug] as const
// The default language the company had when the app was loaded: it does not change under who is working.
export const openedLanguageQueryKey = (slug: string) =>
  ['companies', 'opened-language', slug] as const
export const firstStepsQueryKey = (slug: string) => ['companies', 'first-steps', slug] as const
export const rolesQueryKey = (slug: string) => ['companies', 'roles', slug] as const
export const slugAvailabilityQueryKey = (slug: string) =>
  ['companies', 'slug-availability', slug] as const
export const companyAddressQueryKey = ['companies', 'address'] as const
export const ownedLimitQueryKey = ['companies', 'owned-limit'] as const
export const myCompaniesQueryPrefix = ['companies', 'mine'] as const
export const myCompaniesQueryKey = (query: ListQuery) => [...myCompaniesQueryPrefix, query] as const
export const openLinkQueryKey = (token: string) => ['companies', 'invitation-link', token] as const
