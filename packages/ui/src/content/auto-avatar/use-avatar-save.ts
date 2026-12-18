import { useEffect, useRef, useState } from 'react'
import type { AutoAvatarLabels, AutoAvatarSave } from './auto-avatar-types'

const MAX_BYTES = 5 * 1024 * 1024
const TYPES = ['image/png', 'image/jpeg', 'image/webp']
const DONE_MS = 1500

export const ACCEPT = TYPES.join(',')

// The avatar's own save: checks the file, runs `onSave`, shows the ✓ for 1.5 s or the error under the avatar.
// A choice made while one is saving waits for the answer and then saves too (the latest one, as `useAutoSave`).
export function useAvatarSave({
  onSave,
  labels,
}: {
  onSave: AutoAvatarSave
  labels: AutoAvatarLabels
}) {
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState<string>()
  const running = useRef(false)
  const queued = useRef<{ file: File | null } | null>(null)

  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => () => clearTimeout(timer.current), [])

  const save = async (file: File | null) => {
    setError(undefined)
    // A new attempt: the ✓ of the one before is over; only this one's success shows it again, for its own 1.5 s.
    setDone(false)
    clearTimeout(timer.current)
    if (file && !TYPES.includes(file.type)) return setError(labels.wrongType)
    if (file && file.size > MAX_BYTES) return setError(labels.tooBig)
    setBusy(true)
    try {
      const result = await onSave(file)
      if (result.status === 'saved') {
        setDone(true)
        clearTimeout(timer.current)
        timer.current = setTimeout(() => setDone(false), DONE_MS)
      }
      if (result.status === 'invalid') setError(result.error)
    } catch {
      // The screen shows its own toast when the save fails.
    } finally {
      setBusy(false)
    }
  }

  const submit = async (file: File | null) => {
    if (running.current) {
      queued.current = { file }
      return
    }
    running.current = true
    try {
      let next: { file: File | null } | null = { file }
      while (next) {
        queued.current = null
        await save(next.file)
        next = queued.current
      }
    } finally {
      running.current = false
    }
  }

  return { busy, done, error, submit }
}
