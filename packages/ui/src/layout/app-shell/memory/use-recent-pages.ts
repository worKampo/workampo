import { useCallback, useState } from 'react'

const PREFIX = 'workampo:menu:recent:'
// More than the three the menu shows: the pages the person cannot open now are skipped, and come back if the
// permission does.
const KEPT = 8

export type RecentPages = {
  /** Page ids, the most recent first. */
  ids: readonly string[]
  /** The person opened this page: it goes first and the rest keep their order. */
  visit: (id: string) => void
}

// What this visit saw, per scope, outside any mount: the side menu and the sidebar are different mounts, and a
// browser that refuses storage must still show the second what the first saw. Signing out forgets it.
const seen = new Map<string, string[]>()

/** Sign-out: forget what this visit kept for the browsers that refuse storage. */
export function forgetRecentPages() {
  seen.clear()
}

function read(scope: string): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(PREFIX + scope) ?? 'null')
    if (!Array.isArray(value)) return []
    const ids = value.filter((id): id is string => typeof id === 'string')
    return [...new Set(ids)].slice(0, KEPT)
  } catch {
    return seen.get(scope) ?? []
  }
}

function write(scope: string, ids: readonly string[]) {
  seen.set(scope, [...ids])
  try {
    localStorage.setItem(PREFIX + scope, JSON.stringify(ids))
  } catch {
    // A browser that refuses storage still gives «Recientes» for the visit.
  }
}

/**
 * The pages the person opened last, kept in the browser per area, company and person (the key of
 * `useShellMemory`, under its prefix, so signing out forgets them with the rest). Read at the first render.
 */
export function useRecentPages(scope: string): RecentPages {
  const [state, setState] = useState(() => ({ scope, ids: read(scope) }))
  let current = state
  if (state.scope !== scope) {
    current = { scope, ids: read(scope) }
    setState(current)
  }

  const visit = useCallback(
    (id: string) => {
      setState((previous) => {
        const base = previous.scope === scope ? previous.ids : read(scope)
        if (base[0] === id) return previous.scope === scope ? previous : { scope, ids: base }
        const ids = [id, ...base.filter((other) => other !== id)].slice(0, KEPT)
        write(scope, ids)
        return { scope, ids }
      })
    },
    [scope],
  )

  return { ids: current.ids, visit }
}
