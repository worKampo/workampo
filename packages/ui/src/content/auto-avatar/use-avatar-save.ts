import { useEffect, useRef, useState } from 'react'
import type { AutoAvatarLabels, AutoAvatarSave } from './auto-avatar-types'

const MAX_BYTES = 5 * 1024 * 1024
const TYPES = ['image/png', 'image/jpeg', 'image/webp']
const DONE_MS = 1500

export const ACCEPT = TYPES.join(',')

// The avatar's own save: checks the file, runs `onSave`, shows the ✓ for 1.5 s or the error under the avatar.
// A second choice made while one is saving is dropped.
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

  useEffect(() => {
    if (!done) return
    const timer = setTimeout(() => setDone(false), DONE_MS)

    return () => clearTimeout(timer)
  }, [done])

  const submit = async (file: File | null) => {
    if (running.current) return
    setError(undefined)
    if (file && !TYPES.includes(file.type)) return setError(labels.wrongType)
    if (file && file.size > MAX_BYTES) return setError(labels.tooBig)
    running.current = true
    setBusy(true)
    try {
      const result = await onSave(file)
      if (result.status === 'saved') setDone(true)
      if (result.status === 'invalid') setError(result.error)
    } catch {
      // The screen shows its own toast when the save fails.
    } finally {
      running.current = false
      setBusy(false)
    }
  }

  return { busy, done, error, submit }
}
