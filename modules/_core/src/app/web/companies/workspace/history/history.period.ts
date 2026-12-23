import { useCallback, useState } from 'react'

const DAY_MS = 24 * 60 * 60 * 1000

// How far back the list goes: the API's own 30 days (`from` missing), and 90 when the person asks for more. The start
// is fixed when asked, so every load of the list is of the same period.
export function useHistoryPeriod() {
  const [from, setFrom] = useState<string>()
  const widen = useCallback(() => setFrom(new Date(Date.now() - 90 * DAY_MS).toISOString()), [])

  return {
    from,
    days: from === undefined ? 30 : 90,
    widen: from === undefined ? widen : undefined,
  }
}
