import { useCallback, useState } from 'react'
import type { KeptRows } from '../../data-list/data-list.types'

type Held = { key: string; kept: KeptRows; removing: string[] }

const empty = (key: string): Held => ({ key, kept: { fresh: [], changed: [] }, removing: [] })
const add = (list: string[], ids: string[] = []) => [...new Set([...list, ...ids])]

// The rows a list keeps after a create or an edit, in memory; any change of the query key empties them.
export function useListKeep(queryKey: string) {
  const [held, setHeld] = useState<Held>(() => empty(queryKey))
  const current = held.key === queryKey ? held : empty(queryKey)
  // Drop the old marks for real, so coming back to an earlier query does not bring them back.
  if (held.key !== queryKey) setHeld(current)

  const keep = useCallback(
    ({ fresh, changed }: { fresh?: string[]; changed?: string[] }) => {
      setHeld((prev) => {
        const base = prev.key === queryKey ? prev : empty(queryKey)
        return {
          ...base,
          kept: { fresh: add(base.kept.fresh, fresh), changed: add(base.kept.changed, changed) },
        }
      })
    },
    [queryKey],
  )

  const remove = useCallback(
    (ids: string[]) => {
      if (ids.length === 0) return
      setHeld((prev) => {
        const base = prev.key === queryKey ? prev : empty(queryKey)
        return {
          ...base,
          kept: {
            fresh: base.kept.fresh.filter((id) => !ids.includes(id)),
            changed: base.kept.changed.filter((id) => !ids.includes(id)),
          },
          removing: add(base.removing, ids),
        }
      })
    },
    [queryKey],
  )

  return { kept: current.kept, keep, remove, removing: current.removing }
}
