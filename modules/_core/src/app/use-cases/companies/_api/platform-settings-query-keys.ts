import type { ListQuery } from '@workampo/protocol/list-query'

// The platform's settings, in the backoffice: every list and every record under one key.
export const settingsQueryKey = ['companies', 'backoffice', 'settings'] as const

export const settingsListsQueryKey = [...settingsQueryKey, 'list'] as const

export const settingsListQueryKey = (query: ListQuery) => [...settingsListsQueryKey, query] as const

export const settingRecordQueryKey = (id: string) => [...settingsQueryKey, 'record', id] as const
