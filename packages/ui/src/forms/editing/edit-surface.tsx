import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
} from 'react'

export type EditSurfaceType = 'record' | 'form' | 'settings'

export type EditSurfaceState = {
  type: EditSurfaceType
  readOnly: boolean
  // A piece tells the surface it holds work not yet saved; see `usePendingReport`.
  report: (piece: string, pending: boolean) => void
}

const EditSurfaceContext = createContext<EditSurfaceState | null>(null)

// What a screen that edits is: a record, a form or settings (docs/design/components.md, "Edit surface").
// The pieces inside read it: a Form in a record takes no focus, the save bar hides when it is read-only.
// `onPendingChange` tells the screen around it (a drawer) whether any piece inside holds work not yet saved,
// so closing can ask without each screen wiring `dirty`; a surface inside another passes its pieces up.
export function EditSurface({
  type,
  readOnly = false,
  onPendingChange,
  children,
}: {
  type: EditSurfaceType
  readOnly?: boolean
  onPendingChange?: (pending: boolean) => void
  children?: ReactNode
}) {
  const parent = useContext(EditSurfaceContext)?.report
  const self = useId()
  const pieces = useRef(new Set<string>())
  const told = useRef(false)
  const callbacks = useRef({ parent, onPendingChange })
  callbacks.current = { parent, onPendingChange }
  const report = useCallback(
    (piece: string, pending: boolean) => {
      if (pending) pieces.current.add(piece)
      else pieces.current.delete(piece)
      const any = pieces.current.size > 0
      if (any === told.current) return
      told.current = any
      callbacks.current.onPendingChange?.(any)
      callbacks.current.parent?.(self, any)
    },
    [self],
  )
  const value = useMemo(() => ({ type, readOnly, report }), [type, readOnly, report])

  return <EditSurfaceContext.Provider value={value}>{children}</EditSurfaceContext.Provider>
}

// A piece that holds work not yet saved (a text typed, a group changed) reports it while it does; the
// surface counts the pieces. Outside any surface it does nothing.
export function usePendingReport(pending: boolean) {
  const piece = useId()
  const report = useEditSurface()?.report

  useEffect(() => {
    report?.(piece, pending)

    return () => report?.(piece, false)
  }, [report, piece, pending])
}

// Null outside any surface.
export function useEditSurface(): EditSurfaceState | null {
  return useContext(EditSurfaceContext)
}

// Vite sets the environment: a test run throws, development logs, production does nothing.
export function reportMisuse(message: string) {
  if (import.meta.env?.MODE === 'test') throw new Error(message)
  if (import.meta.env?.DEV) console.error(message)
}
