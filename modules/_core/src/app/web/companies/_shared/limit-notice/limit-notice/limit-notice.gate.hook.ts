import type { UseQueryResult } from '@tanstack/react-query'
import { useState } from 'react'
import { fits, type Usage } from '#domain/_shared/platform-setting/platform-setting'

// What the place of a form that adds something shows: nothing yet, the notice of the limit or the form. It waits for a
// fresh answer, since others add and remove too; without one the form is shown, and the API decides. Once shown, the
// form stays: what was written, or the result of adding the last one, is not taken away.
export function useLimitGate(
  query: Pick<UseQueryResult, 'isFetchedAfterMount' | 'failureCount' | 'fetchStatus'>,
  usage: Usage | undefined,
): 'waiting' | 'full' | 'form' {
  const [isOpen, setIsOpen] = useState(false)
  const isFull = query.isFetchedAfterMount && usage !== undefined && !fits(usage)
  const isAnswered =
    query.isFetchedAfterMount || query.failureCount > 0 || query.fetchStatus === 'paused'
  if (!isOpen && isAnswered && !isFull) setIsOpen(true)
  if (isOpen) return 'form'

  return isFull ? 'full' : 'waiting'
}
