import { useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { focusOn } from './focus-on'

type Asking = { of: string | undefined; error: unknown }

// The notice of data that did not load, whose «Reintentar» does not lose the focus: a query asked again forgets its error
// at once, so the notice stays with it, its button busy, until the answer comes. If the data came, the focus, lost
// with the notice, goes to what `target` gives; if it failed again, it stays on the button. Without `failure` there is no notice.
// `of` is what the query is about, for a record that walks from one to another without mounting again: what is asked
// of one says nothing of the next.
export function useRetry(
  query: { isError: boolean; error: unknown; refetch: () => Promise<unknown>; of?: string },
  target: () => Element | null | undefined,
) {
  const { of } = query
  const [held, setHeld] = useState<Asking>()
  const notice = useRef<HTMLDivElement>(null)
  const shown = useRef(of)
  useLayoutEffect(() => {
    shown.current = of
  }, [of])
  const asking = held?.of === of ? held : undefined
  const failure = asking ?? (query.isError ? { error: query.error } : undefined)

  const retry = async () => {
    if (asking || !failure) return
    const mine = { of, error: failure.error }
    setHeld(mine)
    await query.refetch()
    flushSync(() => setHeld((now) => (now === mine ? undefined : now)))
    if (shown.current !== of) return
    const { activeElement } = document
    // Never taking it from where the person moved it.
    if (!notice.current && (!activeElement || activeElement === document.body)) focusOn(target())
  }

  return { failure, notice: { ref: notice, busy: Boolean(asking), onRetry: () => void retry() } }
}
