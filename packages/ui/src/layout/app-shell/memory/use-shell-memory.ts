import { useCallback, useState } from 'react'
import { forgetRecentPages } from './use-recent-pages'

const PREFIX = 'workampo:menu:'
const OLD_SIDEBAR_KEY = 'workampo:sidebar'

type Saved = { collapsed: boolean; open: Record<string, boolean> }

export type ShellMemory = {
  collapsed: boolean
  setCollapsed: (collapsed: boolean) => void
  open: Record<string, boolean>
  setOpen: (id: string, open: boolean) => void
}

/** A map with no prototype: a lookup of `toString` or `constructor` finds only a saved key. */
function openMap(from: Record<string, boolean>): Record<string, boolean> {
  const map: Record<string, boolean> = Object.create(null) as Record<string, boolean>
  for (const [id, flag] of Object.entries(from)) map[id] = flag
  return map
}

function withFlag(
  open: Record<string, boolean>,
  [id, flag]: readonly [string, boolean],
): Record<string, boolean> {
  const map = openMap(open)
  Object.defineProperty(map, id, {
    value: flag,
    enumerable: true,
    writable: true,
    configurable: true,
  })
  return map
}

function defaults(): Saved {
  return { collapsed: false, open: openMap({}) }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function parse(raw: string | null): Saved {
  if (raw === null) return defaults()
  try {
    const value: unknown = JSON.parse(raw)
    if (!isRecord(value)) return defaults()
    let open = openMap({})
    if (isRecord(value.open)) {
      for (const [id, flag] of Object.entries(value.open)) {
        if (typeof flag === 'boolean') open = withFlag(open, [id, flag])
      }
    }
    return { collapsed: value.collapsed === true, open }
  } catch {
    return defaults()
  }
}

function read(scope: string): Saved {
  try {
    return parse(localStorage.getItem(PREFIX + scope))
  } catch {
    return defaults()
  }
}

function write(scope: string, saved: Saved) {
  try {
    localStorage.setItem(PREFIX + scope, JSON.stringify(saved))
  } catch {
    // A browser that refuses storage still gives a menu that folds for the visit.
  }
}

/** What the browser remembers of the menu, per area, company and person; read at the first render. */
export function useShellMemory(scope: string): ShellMemory {
  const [state, setState] = useState(() => ({ scope, saved: read(scope) }))
  let current = state
  if (state.scope !== scope) {
    current = { scope, saved: read(scope) }
    setState(current)
  }

  const setCollapsed = useCallback(
    (collapsed: boolean) => {
      setState((previous) => {
        const base = previous.scope === scope ? previous.saved : read(scope)
        const saved = { ...base, collapsed }
        write(scope, saved)
        return { scope, saved }
      })
    },
    [scope],
  )

  const setOpen = useCallback(
    (id: string, open: boolean) => {
      setState((previous) => {
        const base = previous.scope === scope ? previous.saved : read(scope)
        const saved = { ...base, open: withFlag(base.open, [id, open]) }
        write(scope, saved)
        return { scope, saved }
      })
    },
    [scope],
  )

  return {
    collapsed: current.saved.collapsed,
    setCollapsed,
    open: current.saved.open,
    setOpen,
  }
}

/** Sign-out and account switch: forget every menu memory and the old sidebar one. */
export function clearShellMemory() {
  forgetRecentPages()
  try {
    const keys: string[] = []
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index)
      if (key?.startsWith(PREFIX)) keys.push(key)
    }
    for (const key of keys) localStorage.removeItem(key)
    localStorage.removeItem(OLD_SIDEBAR_KEY)
  } catch {
    // Nothing to clear in a browser that refuses storage.
  }
}
