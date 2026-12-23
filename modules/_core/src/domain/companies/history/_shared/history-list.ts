import { defineList } from '@workampo/protocol/list-query'

// The value of «Quién» and of «Área» that asks for what support did.
export const SUPPORT = 'support'

// Values of one filter, more than anyone picks on a screen.
export const MAX_FILTER_VALUES = 100

// The company history, by cursor (ADR-0098): only its date sorts it. `from` and `to` are one instant each.
export const historyList = defineList({
  sortable: ['createdAt'],
  defaultSort: '-createdAt',
  search: false,
  filters: { area: {}, action: {}, actorId: {}, targetId: {}, unitId: {}, from: {}, to: {} },
})

// `<module>.<resource>`, the part of an event's key the screens call its area.
export const areaOf = (action: string): string => action.split('.').slice(0, 2).join('.')
