import type { ListQuery } from '@workampo/protocol/list-query'

// Every TanStack Query key of the access domain: hooks import them from here, never from each other.
export const ME_QUERY_KEY = ['access', 'me'] as const
// The language being saved in the account, null when none: the user menu and Mi cuenta share it.
export const CHOSEN_LANGUAGE_QUERY_KEY = ['access', 'chosen-language'] as const
// The accounts as worKampo's team sees them, in the backoffice.
export const allUsersListsQueryKey = ['access', 'backoffice', 'list'] as const
export const allUsersQueryKey = (query: ListQuery) => [...allUsersListsQueryKey, query] as const
export const userRecordQueryKey = (id: string) => ['access', 'backoffice', 'record', id] as const
