import type { listHistory } from '../../_api/history.api'

// What the Historial page reads, named once from the API's answer.
export type HistoryEntry = Awaited<ReturnType<typeof listHistory>>['items'][number]
