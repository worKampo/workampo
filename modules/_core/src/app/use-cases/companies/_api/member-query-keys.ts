import type { ListQuery } from '@workampo/protocol/list-query'

// The lists of the people of a company, apart from the others so the shell does not load them.
export const membersQueryKeys = (slug: string) => ['companies', 'members', slug] as const
export const membersQueryKey = (slug: string, query: ListQuery) =>
  [...membersQueryKeys(slug), query] as const

// Who may receive the company from its owner.
export const ownerCandidatesQueryKey = (slug: string) =>
  ['companies', 'owner-candidates', slug] as const

// The record of an invitation, by the code its address carries, and how many people can still be invited.
export const invitationQueryKeys = (slug: string) => ['companies', 'invitation', slug] as const
export const invitationQueryKey = (slug: string, altKey: string) =>
  [...invitationQueryKeys(slug), altKey] as const
export const invitationLimitQueryKey = (slug: string) =>
  ['companies', 'invitation-limit', slug] as const
