import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { focusOn } from '../focus-on'

type Failure = { error: unknown }

// The notice of data that did not load, whose «Reintentar» does not lose the focus: a query asked again forgets its error
// at once, so the notice stays with it, its button busy, until the answer comes. If the data came, the focus, lost
// with the notice, goes to what `target` gives; if it failed again, it stays on the button. Without `failure` there is no notice.
export function useRetry(
  query: { isError: boolean; error: unknown; refetch: () => Promise<unknown> },
  target: () => Element | null | undefined,
) {
  const [asking, setAsking] = useState<Failure>()
  const notice = useRef<HTMLDivElement>(null)
  const failure = asking ?? (query.isError ? { error: query.error } : undefined)

  const retry = async () => {
    if (asking) return
    setAsking(failure)
    await query.refetch()
    flushSync(() => setAsking(undefined))
    const { activeElement } = document
    // Never taking it from where the person moved it.
    if (!notice.current && (!activeElement || activeElement === document.body)) focusOn(target())
  }

  return { failure, notice: { ref: notice, busy: Boolean(asking), onRetry: () => void retry() } }
}
