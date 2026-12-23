import type { listHistory, readHistoryEntry } from '../../_api/history.api'

// What the Historial page reads, named once from the API's answer.
export type HistoryEntry = Awaited<ReturnType<typeof listHistory>>['items'][number]
// The same with its paths and the others of its request.
export type HistoryRecord = Awaited<ReturnType<typeof readHistoryEntry>>
export type HistoryPerson = HistoryEntry['consequences'][number]['person']
