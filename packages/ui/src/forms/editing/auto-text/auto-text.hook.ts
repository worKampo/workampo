import { type Ref, useEffect, useRef, useState } from 'react'
import type {
  AutoFieldHandle,
  AutoFieldProps,
  AutoFieldResult,
} from '../auto-field/auto-field.types'
import { normalizer, useMounted } from './auto-text.guard'
import { useSavedValue } from './auto-text.saved-value'

const SAVED_MS = 1500

// What a text that saves itself does, for the field that shows it: what is written, the save with what it answers, and
// the notice that someone else changed it, which waits for the person to choose (ticket 548).
export function useAutoText({
  value,
  handle,
  keepSpaces,
  onSave,
}: {
  value: string
  handle: Ref<AutoFieldHandle> | undefined
  keepSpaces: boolean
  onSave: AutoFieldProps['onSave']
}) {
  const normalize = normalizer(keepSpaces)
  const input = useRef<HTMLInputElement>(null)
  const [draft, setDraft] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const saving = useRef(false)
  // The last text typed (null after Esc): an answer that finds it changed leaves the person's edit alone.
  const latest = useRef<string | null>(null)
  const leaving = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const mounted = useMounted()
  useEffect(() => () => clearTimeout(timer.current), [])
  const { saved, keep, base, sending, last } = useSavedValue({ value, handle, input })
  const shown = draft ?? saved
  // What a commit must already compare against: the closure's `saved` is the old one.
  const current = useRef(saved)
  current.current = saved

  // Out of the field without the save that leaving it does: its text may be saved written another way.
  const leave = () => {
    leaving.current = true
    input.current?.blur()
    leaving.current = false
  }

  const settle = () => {
    setDraft(null)
    setError(null)
    setNotice(null)
    base.current = null
  }

  const show = (to: string) => {
    current.current = to
    keep(to)
  }

  const commit = async (raw: string, fromEnter: boolean) => {
    if (saving.current) return
    const next = normalize(raw)
    const unchanged = [current.current, base.current ?? current.current].map(normalize)
    // What it held when the edit began is no change either, also when someone else has put another value since.
    if (unchanged.includes(next)) {
      settle()
      return
    }
    saving.current = true
    sending.current = base.current
    latest.current = raw
    setDone(false) // a new attempt: the ✓ of the one before is over
    clearTimeout(timer.current)
    let result: AutoFieldResult
    try {
      result = await onSave(next)
    } catch {
      result = { status: 'failed' }
    } finally {
      saving.current = false
      sending.current = null
    }
    if (result.status === 'conflict') {
      show(result.theirs)
      base.current = result.theirs
      // Put back with Esc meanwhile: theirs is what there is, with nothing to choose.
      if (latest.current === null) return settle()
      setDraft(latest.current)
      setError(null)
      setNotice(result.notice)
      return
    }
    // Typed or put back meanwhile: the answer is about an older text.
    const edited = latest.current !== raw
    if (result.status === 'saved') {
      const from = base.current ?? current.current
      show(result.value ?? next)
      last.current = { from, to: current.current }
      base.current = current.current
      setNotice(null)
      setDone(true)
      clearTimeout(timer.current)
      timer.current = setTimeout(() => setDone(false), SAVED_MS)
    }
    if (edited) {
      // The person left before the answer: what they typed last saves now. Still in the field, leaving saves it.
      const typed = latest.current
      if (typed !== null && mounted.current && document.activeElement !== input.current) {
        void commit(typed, false)
      }
      return
    }
    if (result.status === 'invalid') {
      // Enter keeps the focus in the field, where Esc cancels; a click away is left alone.
      setDraft(raw)
      setError(result.error)
      return
    }
    settle()
    if (result.status === 'saved' && fromEnter) leave()
  }

  return {
    input,
    shown,
    error,
    notice,
    done,
    dirty: normalize(shown) !== normalize(saved),
    type: (text: string) => {
      if (draft === null) base.current = current.current
      latest.current = text
      setDraft(text)
      setError(null)
    },
    save: () => void commit(input.current?.value ?? shown, true),
    pick: (text: string) => {
      if (draft === null) base.current = current.current
      void commit(text, true)
    },
    // Leaving the field saves what was written, never over someone else's change: that is for the person to choose.
    left: (text: string) => {
      if (!leaving.current && notice === null) void commit(text, false)
    },
    // Esc and ✕: back to what is saved, saving nothing; the blur that follows is not a leave that saves.
    discard: () => {
      settle()
      latest.current = null
      leave()
    },
  }
}
