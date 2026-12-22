import { useEffect, useRef, useState } from 'react'
import type { AutoFieldResult } from '../auto-field/auto-field.types'

const SAVED_MS = 1500

// A control that saves when it changes: what it shows, the error, the ✓ and the save itself. A change made while
// saving waits for the answer and then saves too; a refused, failed or asked value shows the saved one again.
export function useAutoSave<Value>({
  value,
  same,
  onSave,
}: {
  value: Value
  same: (a: Value, b: Value) => boolean
  onSave: (value: Value) => Promise<AutoFieldResult> | AutoFieldResult
}) {
  const [draft, setDraft] = useState<{ value: Value } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  // What was just saved, until the screen passes it back as `value`.
  const [pending, setPending] = useState<{ from: Value; to: Value } | null>(null)
  const saving = useRef(false)
  const queued = useRef<{ value: Value } | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const latest = useRef({ value, onSave })
  latest.current = { value, onSave }

  useEffect(() => () => clearTimeout(timer.current), [])

  // Once the screen passes something other than what was there before the save, the screen is right.
  if (pending && !same(value, pending.from)) setPending(null)
  const saved = pending ? pending.to : value
  const current = useRef(saved)
  current.current = saved

  const run = async (next: Value) => {
    if (same(next, current.current)) {
      setDraft(null)
      setError(null)
      return
    }
    saving.current = true
    // What the screen had before this save: a value that arrives while it is in flight is not this one.
    const from = latest.current.value
    // A new attempt: the ✓ of the one before is over; only this one's `saved` answer shows it again.
    setDone(false)
    clearTimeout(timer.current)
    setDraft({ value: next })
    setError(null)
    let result: AutoFieldResult
    try {
      result = await latest.current.onSave(next)
    } catch {
      result = { status: 'failed' }
    }
    saving.current = false
    if (result.status === 'saved') {
      current.current = next
      setPending({ from, to: next })
      setDone(true)
      clearTimeout(timer.current)
      timer.current = setTimeout(() => setDone(false), SAVED_MS)
    }
    const waiting = queued.current
    if (waiting) {
      queued.current = null
      await run(waiting.value)
      return
    }
    setDraft(null)
    setError(result.status === 'invalid' ? result.error : null)
  }

  const change = (next: Value) => {
    if (saving.current) {
      queued.current = { value: next }
      setDraft({ value: next })
      return
    }
    void run(next)
  }

  return { shown: draft ? draft.value : saved, error, done, change }
}
