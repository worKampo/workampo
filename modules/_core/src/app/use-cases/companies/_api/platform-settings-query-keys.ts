import type { ListQuery } from '@workampo/protocol/list-query'

// The platform's settings, in the backoffice: every list and every record under one key.
export const settingsQueryKey = ['companies', 'backoffice', 'settings'] as const

export const settingsListsQueryKey = [...settingsQueryKey, 'list'] as const

export const settingsListQueryKey = (query: ListQuery) => [...settingsListsQueryKey, query] as const

// Who waits for an answer: it goes with the settings, since saving a figure answers.
export const pendingRequestsQueryKey = [...settingsQueryKey, 'requests'] as const

export const settingRecordQueryKey = (id: string) => [...settingsQueryKey, 'record', id] as const

// Whose record it is: a company's or a person's. What it says of their limits goes with the settings, so changing one
// asks for it again.
export type SettingOwner = { kind: 'company' | 'person'; id: string }

export const settingOwnersQueryKey = [...settingsQueryKey, 'of'] as const

export const ownerLimitsQueryKey = ({ kind, id }: SettingOwner) =>
  [...settingOwnersQueryKey, kind, id, 'limits'] as const

export const ownerHistoryQueryKey = ({ kind, id }: SettingOwner) =>
  [...settingOwnersQueryKey, kind, id, 'history'] as const
